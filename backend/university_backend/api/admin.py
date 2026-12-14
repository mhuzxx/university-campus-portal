from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from .models import (
    Complaint, ComplaintAIConfig, ComplaintAttachment, ComplaintAuditEvent, ComplaintCategory, ComplaintUpdate, FYPDocument, FYPGroup,
    FYPMilestone, FYPProject, HandlingUnit, ShowcaseConsent, ShowcaseProject,
    TalentProfile, TalentScoringConfig, UniversityUser,
)


@admin.register(UniversityUser)
class UniversityUserAdmin(UserAdmin):
    list_display = ('username', 'roll_number', 'email', 'first_name', 'last_name', 'role', 'department', 'gpa', 'is_active')
    list_filter = ('role', 'department', 'is_active')
    fieldsets = UserAdmin.fieldsets + (('University access', {'fields': ('role', 'department', 'roll_number', 'gpa', 'handling_units')}),)
    add_fieldsets = UserAdmin.add_fieldsets + (('University access', {'fields': ('role', 'department', 'roll_number', 'gpa', 'handling_units')}),)


@admin.register(ComplaintAuditEvent)
class ComplaintAuditEventAdmin(admin.ModelAdmin):
    list_display = ('complaint', 'event_type', 'actor', 'created_at')
    list_filter = ('event_type', 'created_at')
    readonly_fields = ('complaint', 'actor', 'event_type', 'details', 'created_at')
    def has_add_permission(self, request): return False
    def has_change_permission(self, request, obj=None): return False
    def has_delete_permission(self, request, obj=None): return False


@admin.register(TalentProfile)
class TalentProfileAdmin(admin.ModelAdmin):
    list_display = ('student', 'project', 'total_score', 'calculated_at')
    list_filter = ('project__group__academic_session', 'project__group__section')
    readonly_fields = ('project', 'student', 'evaluation_score', 'technology_score', 'gpa_score', 'total_score', 'calculated_at')
    def has_add_permission(self, request): return False
    def has_change_permission(self, request, obj=None): return False
    def has_delete_permission(self, request, obj=None): return False


admin.site.register([HandlingUnit, ComplaintCategory, Complaint, ComplaintAttachment, ComplaintUpdate, ComplaintAIConfig, TalentScoringConfig, FYPGroup, FYPProject, FYPMilestone, FYPDocument, ShowcaseProject, ShowcaseConsent])
