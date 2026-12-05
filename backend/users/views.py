import os
from datetime import timedelta
from django.conf import settings
from dotenv import load_dotenv
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError
from rest_framework_simplejwt.serializers import TokenRefreshSerializer
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView
from . import serializers
from .models import User
from .throttles import LoginRateThrottle, RefreshRateThrottle, RegisterRateThrottle

load_dotenv()

CLIENT_ID = os.getenv("CLIENT_ID")


def _set_jwt_cookies(response, access_token=None, refresh_token=None):
    """Attach HttpOnly JWT cookies cleanly and forbid intermediate HTTP caching."""
    secure = getattr(settings, "JWT_COOKIE_SECURE", False)
    samesite = getattr(settings, "JWT_COOKIE_SAMESITE", "Lax")
    response["Cache-Control"] = "no-store"

    if access_token:
        access_lifetime = settings.SIMPLE_JWT.get(
            "ACCESS_TOKEN_LIFETIME", timedelta(minutes=30)
        )
        response.set_cookie(
            key=getattr(settings, "JWT_ACCESS_COOKIE_NAME", "zylnora_access_token"),
            value=str(access_token),
            max_age=int(access_lifetime.total_seconds()),
            httponly=True,
            secure=secure,
            samesite=samesite,
            path="/",
        )

    if refresh_token:
        refresh_lifetime = settings.SIMPLE_JWT.get(
            "REFRESH_TOKEN_LIFETIME", timedelta(days=1)
        )
        response.set_cookie(
            key=getattr(settings, "JWT_REFRESH_COOKIE_NAME", "zylnora_refresh_token"),
            value=str(refresh_token),
            max_age=int(refresh_lifetime.total_seconds()),
            httponly=True,
            secure=secure,
            samesite=samesite,
            path="/",
        )


class CookieTokenObtainPairView(TokenObtainPairView):
    """Issue HttpOnly access & refresh cookies with strict brute-force rate limiting."""

    serializer_class = serializers.MyTokenSerializer
    throttle_classes = [LoginRateThrottle]

    def post(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        try:
            serializer.is_valid(raise_exception=True)
        except TokenError as exc:
            raise InvalidToken(exc.args[0])

        tokens = serializer.validated_data
        user_data = serializers.UserSerializer(serializer.user).data
        response = Response(
            {"authenticated": True, "user": user_data},
            status=status.HTTP_200_OK,
        )
        _set_jwt_cookies(
            response,
            access_token=tokens.get("access"),
            refresh_token=tokens.get("refresh"),
        )
        return response


@api_view(["POST"])
@permission_classes([AllowAny])
@throttle_classes([RefreshRateThrottle])
def cookie_token_refresh(request):
    """Refresh the HttpOnly access cookie from the HttpOnly refresh cookie."""
    refresh_cookie_name = getattr(
        settings, "JWT_REFRESH_COOKIE_NAME", "zylnora_refresh_token"
    )
    refresh_token = request.COOKIES.get(refresh_cookie_name) or request.data.get("refresh")
    if not refresh_token:
        resp = Response(
            {"detail": "Refresh token missing."},
            status=status.HTTP_401_UNAUTHORIZED,
        )
        resp["Cache-Control"] = "no-store"
        return resp

    serializer = TokenRefreshSerializer(data={"refresh": refresh_token})
    try:
        serializer.is_valid(raise_exception=True)
    except TokenError:
        resp = Response(
            {"detail": "Refresh token is invalid or expired."},
            status=status.HTTP_401_UNAUTHORIZED,
        )
        resp["Cache-Control"] = "no-store"
        return resp

    data = serializer.validated_data
    response = Response({"refreshed": True}, status=status.HTTP_200_OK)
    _set_jwt_cookies(
        response,
        access_token=data.get("access"),
        refresh_token=data.get("refresh"),
    )
    return response


@api_view(["POST"])
@permission_classes([AllowAny])
def logout_view(request):
    """Clear HttpOnly JWT auth cookies cleanly."""
    samesite = getattr(settings, "JWT_COOKIE_SAMESITE", "Lax")
    response = Response({"detail": "Signed out."}, status=status.HTTP_200_OK)
    response["Cache-Control"] = "no-store"
    response.delete_cookie(
        getattr(settings, "JWT_ACCESS_COOKIE_NAME", "zylnora_access_token"),
        path="/",
        samesite=samesite,
    )
    response.delete_cookie(
        getattr(settings, "JWT_REFRESH_COOKIE_NAME", "zylnora_refresh_token"),
        path="/",
        samesite=samesite,
    )
    return response


@api_view(["GET"])
@permission_classes([AllowAny])
def is_healthy(request):
    return Response({"status": "healthy"}, status=status.HTTP_200_OK)


@api_view(["POST"])
@permission_classes([AllowAny])
@throttle_classes([RegisterRateThrottle])
def create_user(request):
    serializer = serializers.UserSerializer(data=request.data)
    if serializer.is_valid():
        serializer.save()
        return Response(serializer.data, status=status.HTTP_201_CREATED)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(["POST"])
@permission_classes([AllowAny])
@throttle_classes([LoginRateThrottle])
def google_login(request):
    token = request.data.get("token")

    try:
        idinfo = id_token.verify_oauth2_token(
            token, google_requests.Request(), CLIENT_ID
        )
        email = idinfo["email"]
        name = idinfo.get("name", email.split("@")[0])
        avatar = idinfo.get("picture")

        user, created = User.objects.get_or_create(
            email=email,
            defaults={
                "username": name,
                "avatar": avatar,
            },
        )
        if not user.is_active:
            return Response({"detail": "Account disabled"}, status=403)

        if not created and avatar:
            user.avatar = avatar
            user.save()

        refresh = RefreshToken.for_user(user)
        response = Response(
            {
                "authenticated": True,
                "user": serializers.UserSerializer(user).data,
            },
            status=status.HTTP_200_OK,
        )
        _set_jwt_cookies(
            response,
            access_token=str(refresh.access_token),
            refresh_token=str(refresh),
        )
        return response

    except ValueError:
        return Response({"error": "Invalid token"}, status=400)
    except Exception as exc:
        return Response({"error": str(exc)}, status=500)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def whoami(request):
    serializer = serializers.UserSerializer(request.user)
    response = Response(serializer.data, status=status.HTTP_200_OK)
    response["Cache-Control"] = "no-store"
    return response
