# Flutter mobile app

This is the Flutter companion for the University portal. It includes secure token storage, sign-in, role-aware account summary, complaint list/creation/tracking, read-only FYP project/milestone views, scripted campus navigation help, sample notices, and a profile view. It uses synthetic development records only.

## Run

1. Install Flutter 3.22+ and Android Studio with an emulator.
2. Start Django from `../backend` and create a development account (see the root README).
3. Run `flutter pub get`.
4. Run `flutter run --dart-define=UNIVERSITY_API_URL=http://10.0.2.2:8000` on the Android emulator. For a physical device, pass the development machine's reachable LAN address.

The Android emulator host alias is `10.0.2.2`. Use HTTPS and approved university identity configuration before any non-local deployment. No production endpoint is configured. Staff review, FYP edits, document uploads and real push notifications are not implemented in mobile. Notices are sample cards, and assistant replies are local scripted help.

## Validation limitation

Flutter/Dart and Android SDK/emulator were unavailable in the build environment when this project was authored. Run `flutter analyze` and `flutter test` after installing the SDK. This folder is source, not a verified APK.
