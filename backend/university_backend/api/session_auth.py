import json
from django.contrib.auth import authenticate, login, logout
from django.core.cache import cache
from django.http import JsonResponse
from django.middleware.csrf import get_token
from django.views.decorators.csrf import csrf_protect, ensure_csrf_cookie
from django.views.decorators.http import require_GET, require_http_methods


def public_user(user):
    return {
        'id': user.pk,
        'username': user.username,
        'name': user.get_full_name() or user.username,
        'role': user.role,
        'department': user.department,
        'is_superuser': user.is_superuser,
    }


@ensure_csrf_cookie
@require_GET
def csrf_cookie(request):
    return JsonResponse({'csrfToken': get_token(request)})


@csrf_protect
@require_http_methods(['GET', 'POST', 'DELETE'])
def session_auth(request):
    if request.method == 'GET':
        if not request.user.is_authenticated:
            return JsonResponse({'detail': 'Authentication required.'}, status=401)
        return JsonResponse({'user': public_user(request.user)})

    if request.method == 'POST':
        try:
            payload = json.loads(request.body or '{}')
        except (json.JSONDecodeError, UnicodeDecodeError):
            return JsonResponse({'detail': 'Send a valid JSON body.'}, status=400)
        username = str(payload.get('username', '')).strip()
        password = payload.get('password', '')
        if not username or not isinstance(password, str):
            return JsonResponse({'detail': 'Enter a username and password.'}, status=400)
        address = request.META.get('REMOTE_ADDR', 'unknown')
        attempt_key = f'university-login:{address}'
        if int(cache.get(attempt_key, 0)) >= 10:
            return JsonResponse({'detail': 'Too many sign-in attempts. Try again later.'}, status=429)
        user = authenticate(request, username=username, password=password)
        if user is None or not user.is_active:
            try:
                cache.incr(attempt_key)
            except ValueError:
                cache.set(attempt_key, 1, timeout=3600)
            return JsonResponse({'detail': 'The username or password is not valid.'}, status=401)
        cache.delete(attempt_key)
        login(request, user)
        return JsonResponse({'user': public_user(user)})

    logout(request)
    return JsonResponse({'signedOut': True})
