from rest_framework.authtoken.views import ObtainAuthToken
from rest_framework.throttling import AnonRateThrottle


class LoginRateThrottle(AnonRateThrottle):
    scope = 'login'


class RateLimitedTokenView(ObtainAuthToken):
    throttle_classes = [LoginRateThrottle]
