# Web implementation notes

## Authentication and roles

The public portal separates complaints, the FYP portal, and staff sign-in. Complaint submitters provide a name and roll number without registering; the response shows a one-time random tracking code, and status lookup requires both that code and the complaint reference. The server stores only a hash of the tracking code. Staff use Django session authentication with CSRF protection. The FYP entry offers student-only registration/sign-in and a distinct supervisor sign-in. Registration always assigns the student role; supervisors and staff must be provisioned through admin. New student accounts need coordinator group assignment before they see FYP records. Roles control navigation and Django querysets/actions enforce ownership, handling-unit membership, supervisor assignment, coordinator/admin rights, and industry profile visibility.

## Complaints

Public complaint submissions persist through the API with the submitter's name and roll number. When there is no model, public cases are placed in the configured General Triage unit and need staff review. The server applies configurable urgency rules and an optional trained TF-IDF classifier. Automatic route decisions require the feature toggle, confidence threshold, configured category/unit mapping, and a category that does not mandate manual review. Staff sign in, review through their permitted unit, and provide a reason when changing a predicted category or priority. Status transitions and append-only audit history are persisted. Email delivery is attempted after commit and outcome is recorded; local development defaults to console email.

PDF, DOC/DOCX, PNG, and JPG attachments are size-limited, checked against file signatures, stored privately, and downloaded through an authenticated complaint-scoped endpoint.

## FYP and talent

CS students and assigned staff work on role-scoped groups, proposals, milestones, and reviews. Completing a milestone requires a 0–100 review score. Project closeout requires all milestones complete and scored and GPA for members when configured. It calculates a profile using admin-configurable criteria (defaults: 50% evaluation, 30% technology complexity, 20% GPA).

Students control industry sharing consent. Coordinator approval is required after consent. Industry accounts receive a serializer containing only student name, project, technologies, session and overall talent score; GPA and component scores are not returned. Withdrawing consent clears the approval and removes the profile from directory results. FYP documents are privately stored and downloads verify project membership/assignment.

## Current limitations

Student registration collects a name and roll number but does not check them against an official university identity source or send email verification. Public complaints store the provided name/roll number; the one-time status code protects later lookup. Student-created accounts remain limited to the student role and have no FYP group until a coordinator assigns one.

The existing public project showcase has a separate flow that requires consent from every current member and coordinator approval.

## Remaining gaps

The navigation assistant is scripted. No approved complaint corpus or final university rule set has been supplied; no accuracy or production AI claim is made. Flutter remains a partial student client and has not been built or emulator-tested in this workspace. Live email, identity-provider integration, and production hosting are not configured.
