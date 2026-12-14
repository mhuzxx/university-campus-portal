from django.contrib import admin
from django.urls import include, path
from rest_framework.routers import DefaultRouter
from university_backend.api.auth import RateLimitedTokenView
from university_backend.api.session_auth import csrf_cookie, session_auth
from university_backend.api.views import (
    ComplaintViewSet, FYPGroupViewSet, FYPProjectViewSet, HandlingUnitViewSet,
    CategoryViewSet, MilestoneViewSet, DocumentViewSet, ShowcaseProjectViewSet, TalentProfileViewSet,
    current_user, health, TriageSuggestionView, FYPStudentLookup, FYPSupervisorLookup, public_showcase,
    register_fyp_student, public_complaint_submit, public_complaint_track,
)

router = DefaultRouter()
router.register('complaints', ComplaintViewSet, basename='complaint')
router.register('handling-units', HandlingUnitViewSet, basename='handling-unit')
router.register('categories', CategoryViewSet, basename='category')
router.register('fyp-groups', FYPGroupViewSet, basename='fyp-group')
router.register('fyp-projects', FYPProjectViewSet, basename='fyp-project')
router.register('milestones', MilestoneViewSet, basename='milestone')
router.register('documents', DocumentViewSet, basename='document')
router.register('showcase', ShowcaseProjectViewSet, basename='showcase')
router.register('talent-profiles', TalentProfileViewSet, basename='talent-profile')

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/health/', health, name='health'),
    path('api/auth/me/', current_user, name='api-current-user'),
    path('api/triage/suggest/', TriageSuggestionView.as_view(), name='api-triage-suggest'),
    path('api/fyp-students/', FYPStudentLookup.as_view(), name='api-fyp-student-lookup'),
    path('api/fyp-supervisors/', FYPSupervisorLookup.as_view(), name='api-fyp-supervisor-lookup'),
    path('api/public/showcase/', public_showcase, name='api-public-showcase'),
    path('api/auth/csrf/', csrf_cookie, name='csrf-cookie'),
    path('api/auth/session/', session_auth, name='session-auth'),
    path('api/auth/register-fyp-student/', register_fyp_student, name='register-fyp-student'),
    path('api/public/complaints/', public_complaint_submit, name='public-complaint-submit'),
    path('api/public/complaints/track/', public_complaint_track, name='public-complaint-track'),
    path('api/auth/token/', RateLimitedTokenView.as_view(), name='api-token-auth'),
    path('api/', include(router.urls)),
]
