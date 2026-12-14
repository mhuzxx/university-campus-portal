import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:http/http.dart' as http;

// Android emulator: http://10.0.2.2:8000. Override with --dart-define for a device.
const apiBase = String.fromEnvironment('UNIVERSITY_API_URL', defaultValue: 'http://10.0.2.2:8000');
const navy = Color(0xFF18345A);
const blue = Color(0xFF2F6FB2);
const secureStorage = FlutterSecureStorage();

void main() => runApp(const CampusApp());

class CampusApp extends StatelessWidget {
  const CampusApp({super.key});
  @override
  Widget build(BuildContext context) => MaterialApp(
    title: 'University Campus', debugShowCheckedModeBanner: false,
    theme: ThemeData(colorScheme: ColorScheme.fromSeed(seedColor: blue), scaffoldBackgroundColor: const Color(0xFFF5F7FB), useMaterial3: true),
    home: const SessionGate(),
  );
}

class ApiClient {
  static Future<Map<String, dynamic>> request(String path, {String method = 'GET', Map<String, dynamic>? body, String? token}) async {
    final uri = Uri.parse('$apiBase$path');
    final headers = <String, String>{'Accept': 'application/json', if (body != null) 'Content-Type': 'application/json', if (token != null) 'Authorization': 'Token $token'};
    final request = http.Request(method, uri)..headers.addAll(headers);
    if (body != null) request.body = jsonEncode(body);
    final response = await http.Response.fromStream(await request.send());
    final decoded = response.body.isEmpty ? <String, dynamic>{} : jsonDecode(response.body);
    if (response.statusCode < 200 || response.statusCode >= 300) {
      final detail = decoded is Map ? (decoded['detail'] ?? (decoded.values.isEmpty ? null : decoded.values.first)) : null;
      throw Exception(detail?.toString() ?? 'Request failed (${response.statusCode}).');
    }
    return Map<String, dynamic>.from(decoded as Map);
  }
}

class SessionGate extends StatefulWidget {
  const SessionGate({super.key});
  @override
  State<SessionGate> createState() => _SessionGateState();
}
class _SessionGateState extends State<SessionGate> {
  String? token;
  Map<String, dynamic>? user;
  bool checking = true;
  @override
  void initState() { super.initState(); _restore(); }
  Future<void> _restore() async {
    try {
      final saved = await secureStorage.read(key: 'api-token');
      if (saved != null) {
        final profile = await ApiClient.request('/api/auth/me/', token: saved);
        if (mounted) setState(() { token = saved; user = profile; });
      }
    } catch (_) { await secureStorage.delete(key: 'api-token'); }
    if (mounted) setState(() => checking = false);
  }
  void signedIn(String authToken, Map<String, dynamic> profile) => setState(() { token = authToken; user = profile; });
  Future<void> signOut() async { await secureStorage.delete(key: 'api-token'); if (mounted) setState(() { token = null; user = null; }); }
  @override
  Widget build(BuildContext context) {
    if (checking) return const Scaffold(body: Center(child: CircularProgressIndicator()));
    if (token == null || user == null) return LoginScreen(onSignedIn: signedIn);
    return CampusHome(token: token!, user: user!, onSignOut: signOut);
  }
}

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key, required this.onSignedIn});
  final void Function(String, Map<String, dynamic>) onSignedIn;
  @override
  State<LoginScreen> createState() => _LoginScreenState();
}
class _LoginScreenState extends State<LoginScreen> {
  final username = TextEditingController(); final password = TextEditingController();
  bool busy = false; String? error;
  Future<void> login() async {
    setState(() { busy = true; error = null; });
    try {
      final result = await ApiClient.request('/api/auth/token/', method: 'POST', body: {'username': username.text.trim(), 'password': password.text});
      final authToken = result['token'] as String;
      final profile = await ApiClient.request('/api/auth/me/', token: authToken);
      await secureStorage.write(key: 'api-token', value: authToken);
      widget.onSignedIn(authToken, profile);
    } catch (e) { setState(() => error = e.toString().replaceFirst('Exception: ', '')); }
    finally { if (mounted) setState(() => busy = false); }
  }
  @override
  Widget build(BuildContext context) => Scaffold(body: SafeArea(child: Center(child: SingleChildScrollView(padding: const EdgeInsets.all(24), child: ConstrainedBox(constraints: const BoxConstraints(maxWidth: 420), child: Card(child: Padding(padding: const EdgeInsets.all(24), child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
    const Icon(Icons.account_balance, color: blue, size: 52), const SizedBox(height: 12), Text('University Campus', textAlign: TextAlign.center, style: Theme.of(context).textTheme.headlineSmall?.copyWith(color: navy, fontWeight: FontWeight.bold)), const SizedBox(height: 8), const Text('Sign in with a university demo account.', textAlign: TextAlign.center), const SizedBox(height: 24),
    TextField(controller: username, decoration: const InputDecoration(labelText: 'Username', border: OutlineInputBorder())), const SizedBox(height: 14), TextField(controller: password, obscureText: true, decoration: const InputDecoration(labelText: 'Password', border: OutlineInputBorder())),
    if (error != null) Padding(padding: const EdgeInsets.only(top: 12), child: Text(error!, style: const TextStyle(color: Colors.red))), const SizedBox(height: 18), FilledButton(onPressed: busy ? null : login, child: Text(busy ? 'Signing in…' : 'Sign in')),
    const SizedBox(height: 14), const Text('Development backend only · Synthetic data · No public registration', textAlign: TextAlign.center, style: TextStyle(fontSize: 12, color: Colors.black54)),
  ])))))));
}

class CampusHome extends StatefulWidget {
  const CampusHome({super.key, required this.token, required this.user, required this.onSignOut});
  final String token; final Map<String, dynamic> user; final Future<void> Function() onSignOut;
  @override
  State<CampusHome> createState() => _CampusHomeState();
}
class _CampusHomeState extends State<CampusHome> {
  int index = 0;
  @override
  Widget build(BuildContext context) {
    final pages = [
      DashboardScreen(user: widget.user),
      ComplaintsScreen(token: widget.token),
      TrackingScreen(token: widget.token), FypScreen(token: widget.token), MoreScreen(user: widget.user),
    ];
    return Scaffold(appBar: AppBar(title: const Text('University Campus'), actions: [IconButton(tooltip: 'Sign out', onPressed: widget.onSignOut, icon: const Icon(Icons.logout))]), body: pages[index], bottomNavigationBar: NavigationBar(selectedIndex: index, onDestinationSelected: (value) => setState(() => index = value), destinations: const [
      NavigationDestination(icon: Icon(Icons.dashboard_outlined), label: 'Home'), NavigationDestination(icon: Icon(Icons.assignment_outlined), label: 'Complaints'), NavigationDestination(icon: Icon(Icons.timeline), label: 'Tracking'), NavigationDestination(icon: Icon(Icons.school_outlined), label: 'FYP'), NavigationDestination(icon: Icon(Icons.more_horiz), label: 'More'),
    ]));
  }
}

class DashboardScreen extends StatelessWidget {
  const DashboardScreen({super.key, required this.user}); final Map<String, dynamic> user;
  @override
  Widget build(BuildContext context) => ListView(padding: const EdgeInsets.all(18), children: [
    Text('Welcome, ${user['name']}', style: Theme.of(context).textTheme.headlineSmall?.copyWith(color: navy, fontWeight: FontWeight.bold)), const SizedBox(height: 6), Text('${user['role'].toString().replaceAll('_', ' ')} · ${user['department']}'), const SizedBox(height: 18),
    const _InfoCard(icon: Icons.verified_user_outlined, title: 'Signed-in workspace', description: 'Your account role determines which complaint records the API returns.'),
    const _InfoCard(icon: Icons.assignment_outlined, title: 'Complaints', description: 'View and submit synthetic development cases.'),
    const _InfoCard(icon: Icons.school_outlined, title: 'FYP workspace', description: 'Academic project screens are preview-only until the university policies and records are supplied.'),
    const _InfoCard(icon: Icons.smart_toy_outlined, title: 'AI and assistant', description: 'No production AI decisions. Suggestions require staff review.'),
  ]);
}

class ComplaintsScreen extends StatefulWidget {
  const ComplaintsScreen({super.key, required this.token}); final String token;
  @override
  State<ComplaintsScreen> createState() => _ComplaintsScreenState();
}
class _ComplaintsScreenState extends State<ComplaintsScreen> {
  List<dynamic> cases = []; bool loading = true; String? error;
  @override
  void initState() { super.initState(); load(); }
  Future<void> load() async {
    setState(() { loading = true; error = null; });
    try { final result = await ApiClient.request('/api/complaints/', token: widget.token); setState(() => cases = (result['results'] as List?) ?? []); }
    catch (e) { setState(() => error = e.toString()); } finally { if (mounted) setState(() => loading = false); }
  }
  Future<void> create() async {
    final title = TextEditingController(); final description = TextEditingController(); final location = TextEditingController();
    final categories = await ApiClient.request('/api/categories/', token: widget.token);
    final choices = (categories['results'] as List?) ?? [];
    if (!mounted) return;
    var categoryId = choices.isNotEmpty ? choices.first['id'] as int : 0;
    final accepted = await showDialog<bool>(context: context, builder: (dialogContext) => StatefulBuilder(builder: (context, update) => AlertDialog(title: const Text('New complaint'), content: SingleChildScrollView(child: Column(mainAxisSize: MainAxisSize.min, children: [
      TextField(controller: title, decoration: const InputDecoration(labelText: 'Title')), TextField(controller: description, maxLines: 3, decoration: const InputDecoration(labelText: 'Description')), TextField(controller: location, decoration: const InputDecoration(labelText: 'Campus location')),
      DropdownButtonFormField<int>(value: categoryId == 0 ? null : categoryId, decoration: const InputDecoration(labelText: 'Category'), items: choices.map((item) => DropdownMenuItem<int>(value: item['id'] as int, child: Text(item['name'] as String))).toList(), onChanged: (value) => update(() => categoryId = value ?? 0)),
      const Padding(padding: EdgeInsets.only(top: 12), child: Text('Synthetic development data only. Attachments are not supported.', style: TextStyle(fontSize: 12))),
    ])), actions: [TextButton(onPressed: () => Navigator.pop(dialogContext, false), child: const Text('Cancel')), FilledButton(onPressed: () => Navigator.pop(dialogContext, true), child: const Text('Submit'))]));
    if (accepted != true) return;
    if (title.text.trim().length < 5 || description.text.trim().length < 15 || location.text.trim().length < 3 || categoryId == 0) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Enter a title (5+ characters), description (15+), location, and category.')));
      return;
    }
    try {
      await ApiClient.request('/api/complaints/', method: 'POST', token: widget.token, body: {'title': title.text, 'description': description.text, 'campus_location': location.text, 'category': categoryId, 'priority': 'normal'});
      await load();
    } catch (e) { if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString()))); }
  }
  @override
  Widget build(BuildContext context) => RefreshIndicator(onRefresh: load, child: ListView(padding: const EdgeInsets.all(16), children: [
    Row(children: [Expanded(child: Text('My complaints', style: Theme.of(context).textTheme.headlineSmall?.copyWith(color: navy, fontWeight: FontWeight.bold))), IconButton(onPressed: create, icon: const Icon(Icons.add_circle, color: blue), tooltip: 'New complaint')]),
    if (loading) const Center(child: Padding(padding: EdgeInsets.all(24), child: CircularProgressIndicator())), if (error != null) _InfoCard(icon: Icons.error_outline, title: 'Could not load cases', description: error!, action: TextButton(onPressed: load, child: const Text('Retry'))),
    if (!loading && error == null && cases.isEmpty) const _InfoCard(icon: Icons.inbox_outlined, title: 'No complaints yet', description: 'Use + to submit a synthetic development case.'),
    ...cases.map((item) => Card(child: ListTile(leading: const CircleAvatar(child: Icon(Icons.assignment_outlined)), title: Text(item['title'] ?? ''), subtitle: Text('${item['reference']} · ${item['category_name'] ?? 'Pending review'}'), trailing: Text((item['status'] ?? '').toString().replaceAll('_', ' ')))),
  ]));
}

class TrackingScreen extends StatefulWidget {
  const TrackingScreen({super.key, required this.token}); final String token;
  @override
  State<TrackingScreen> createState() => _TrackingScreenState();
}
class _TrackingScreenState extends State<TrackingScreen> {
  List<dynamic> cases = []; bool loading = true; String? error;
  @override
  void initState() { super.initState(); load(); }
  Future<void> load() async {
    setState(() { loading = true; error = null; });
    try { final result = await ApiClient.request('/api/complaints/', token: widget.token); setState(() => cases = (result['results'] as List?) ?? []); }
    catch (e) { setState(() => error = e.toString()); } finally { if (mounted) setState(() => loading = false); }
  }
  String statusLabel(dynamic value) => value.toString().replaceAll('_', ' ');
  @override
  Widget build(BuildContext context) => RefreshIndicator(onRefresh: load, child: ListView(padding: const EdgeInsets.all(16), children: [
    Text('Complaint tracking', style: Theme.of(context).textTheme.headlineSmall?.copyWith(color: navy, fontWeight: FontWeight.bold)),
    if (loading) const Padding(padding: EdgeInsets.all(24), child: Center(child: CircularProgressIndicator())),
    if (error != null) _InfoCard(icon: Icons.error_outline, title: 'Could not load tracking', description: error!, action: TextButton(onPressed: load, child: const Text('Retry'))),
    if (!loading && error == null && cases.isEmpty) const _InfoCard(icon: Icons.inbox_outlined, title: 'No cases to track', description: 'Submitted complaints will appear here.'),
    ...cases.map((item) => Card(child: ExpansionTile(leading: const Icon(Icons.timeline, color: blue), title: Text(item['title'] ?? ''), subtitle: Text('${item['reference']} · ${statusLabel(item['status'])}'), children: [
      ListTile(title: const Text('Category'), subtitle: Text(item['category_name'] ?? 'Pending human review')),
      ListTile(title: const Text('Handling unit'), subtitle: Text(item['handling_unit_name'] ?? 'Awaiting staff review')),
      ...(item['updates'] as List? ?? []).map((update) => ListTile(leading: const Icon(Icons.check_circle_outline), title: Text(statusLabel(update['new_status'])), subtitle: Text('${update['note'] ?? 'Status updated'} · ${update['created_at']}'))),
    ]))),
  ]));
}
class FypScreen extends StatefulWidget {
  const FypScreen({super.key, required this.token}); final String token;
  @override
  State<FypScreen> createState() => _FypScreenState();
}
class _FypScreenState extends State<FypScreen> {
  List<dynamic> projects = []; List<dynamic> milestones = []; bool loading = true; String? error;
  @override
  void initState() { super.initState(); load(); }
  Future<void> load() async {
    setState(() { loading = true; error = null; });
    try {
      final results = await Future.wait([ApiClient.request('/api/fyp-projects/', token: widget.token), ApiClient.request('/api/milestones/', token: widget.token)]);
      setState(() { projects = (results[0]['results'] as List?) ?? []; milestones = (results[1]['results'] as List?) ?? []; });
    } catch (e) { setState(() => error = e.toString()); } finally { if (mounted) setState(() => loading = false); }
  }
  String label(dynamic value) => value.toString().replaceAll('_', ' ');
  @override
  Widget build(BuildContext context) => RefreshIndicator(onRefresh: load, child: ListView(padding: const EdgeInsets.all(16), children: [
    Text('FYP Management', style: Theme.of(context).textTheme.headlineSmall?.copyWith(color: navy, fontWeight: FontWeight.bold)), const SizedBox(height: 10),
    if (loading) const Center(child: Padding(padding: EdgeInsets.all(24), child: CircularProgressIndicator())),
    if (error != null) _InfoCard(icon: Icons.error_outline, title: 'Could not load FYP records', description: error!, action: TextButton(onPressed: load, child: const Text('Retry'))),
    if (!loading && error == null && projects.isEmpty) const _InfoCard(icon: Icons.groups_outlined, title: 'No FYP projects available', description: 'Projects appear here when your account is a Computer Science group member, assigned supervisor, coordinator or university administrator.'),
    ...projects.map((project) => Card(child: ExpansionTile(leading: const Icon(Icons.school_outlined, color: blue), title: Text(project['title'] ?? ''), subtitle: Text('Group ${project['group_code']} · ${label(project['proposal_decision'])}'), children: [
      ListTile(title: const Text('Objectives'), subtitle: Text(project['objectives']?.toString().isNotEmpty == true ? project['objectives'] : 'No objectives recorded.')),
      ...milestones.where((item) => item['project'] == project['id']).map((item) => ListTile(leading: const Icon(Icons.flag_outlined), title: Text(item['name'] ?? ''), subtitle: Text('${label(item['status'])} · ${item['due_date'] ?? 'No due date'}'))),
    ]))),
    const _InfoCard(icon: Icons.info_outline, title: 'Development data only', description: 'No real students, supervisors or evaluation decisions are included. Document file bytes are not uploaded by this mobile app.'),
  ]));
}
class MoreScreen extends StatefulWidget {
  const MoreScreen({super.key, required this.user}); final Map<String, dynamic> user;
  @override
  State<MoreScreen> createState() => _MoreScreenState();
}
class _MoreScreenState extends State<MoreScreen> {
  String? selected;
  @override
  Widget build(BuildContext context) {
    if (selected == 'assistant') return _AssistantPage(onBack: () => setState(() => selected = null));
    if (selected == 'notifications') return _NotificationsPage(onBack: () => setState(() => selected = null));
    if (selected == 'profile') return _ProfilePage(user: widget.user, onBack: () => setState(() => selected = null));
    return ListView(padding: const EdgeInsets.all(16), children: [
      Text('More services', style: Theme.of(context).textTheme.headlineSmall?.copyWith(color: navy, fontWeight: FontWeight.bold)),
      const SizedBox(height: 8),
      _MenuCard(icon: Icons.chat_bubble_outline, title: 'AI Assistant', subtitle: 'Scripted campus navigation help', onTap: () => setState(() => selected = 'assistant')),
      _MenuCard(icon: Icons.notifications_none, title: 'Notifications', subtitle: 'Development sample notices', onTap: () => setState(() => selected = 'notifications')),
      _MenuCard(icon: Icons.person_outline, title: 'Profile', subtitle: 'Your signed-in account details', onTap: () => setState(() => selected = 'profile')),
    ]);
  }
}

class _AssistantPage extends StatefulWidget {
  const _AssistantPage({required this.onBack}); final VoidCallback onBack;
  @override
  State<_AssistantPage> createState() => _AssistantPageState();
}
class _AssistantPageState extends State<_AssistantPage> {
  final input = TextEditingController();
  final messages = <({bool fromUser, String text})>[
    (fromUser: false, text: 'Hello. I can point you to complaint tracking, FYP milestones, or account help. This is scripted guidance, not an AI service.'),
  ];
  String replyFor(String prompt) {
    final text = prompt.toLowerCase();
    if (text.contains('complaint') || text.contains('case')) return 'Open Complaints to view your cases, or Tracking to see status and staff notes.';
    if (text.contains('fyp') || text.contains('milestone') || text.contains('project')) return 'Open FYP to see authorized project and milestone records for your account.';
    if (text.contains('profile') || text.contains('account')) return 'Open More services → Profile to review your signed-in account details.';
    return 'Try asking where to find complaints, tracking, FYP milestones, or your profile. For official decisions, contact university staff.';
  }
  void send() {
    final prompt = input.text.trim(); if (prompt.isEmpty) return;
    setState(() { messages.add((fromUser: true, text: prompt)); messages.add((fromUser: false, text: replyFor(prompt))); input.clear(); });
  }
  @override
  Widget build(BuildContext context) => Column(children: [
    _SubpageHeader(title: 'AI Assistant', onBack: widget.onBack),
    const Padding(padding: EdgeInsets.symmetric(horizontal: 16), child: _InfoCard(icon: Icons.info_outline, title: 'Scripted help only', description: 'Messages are generated from simple local rules. Nothing is sent to an AI model or used for university decisions.')),
    Expanded(child: ListView(padding: const EdgeInsets.all(16), children: messages.map((message) => Align(alignment: message.fromUser ? Alignment.centerRight : Alignment.centerLeft, child: Container(margin: const EdgeInsets.only(bottom: 10), padding: const EdgeInsets.all(13), constraints: const BoxConstraints(maxWidth: 340), decoration: BoxDecoration(color: message.fromUser ? const Color(0xFFE5EEFA) : Colors.white, borderRadius: BorderRadius.circular(16)), child: Text(message.text))).toList())),
    SafeArea(top: false, child: Padding(padding: const EdgeInsets.fromLTRB(14, 6, 14, 10), child: Row(children: [Expanded(child: TextField(controller: input, onSubmitted: (_) => send(), decoration: const InputDecoration(hintText: 'Ask where to find a service', border: OutlineInputBorder()))), const SizedBox(width: 8), IconButton.filled(onPressed: send, icon: const Icon(Icons.send), tooltip: 'Send message')]))),
  ]);
}

class _NotificationsPage extends StatelessWidget {
  const _NotificationsPage({required this.onBack}); final VoidCallback onBack;
  @override
  Widget build(BuildContext context) => Column(children: [
    _SubpageHeader(title: 'Notifications', onBack: onBack),
    const Expanded(child: SingleChildScrollView(padding: EdgeInsets.all(16), child: Column(children: [
      _InfoCard(icon: Icons.notifications_active_outlined, title: 'Development preview', description: 'Notifications are sample cards only. The project does not send push notifications or email.'),
      _InfoCard(icon: Icons.assignment_outlined, title: 'Complaint updates', description: 'Refresh Complaint Tracking to see current status and review notes.'),
      _InfoCard(icon: Icons.school_outlined, title: 'Academic updates', description: 'Refresh FYP to see the latest authorized project and milestone records.'),
    ]))),
  ]);
}

class _ProfilePage extends StatelessWidget {
  const _ProfilePage({required this.user, required this.onBack}); final Map<String, dynamic> user; final VoidCallback onBack;
  @override
  Widget build(BuildContext context) => Column(children: [
    _SubpageHeader(title: 'Profile', onBack: onBack),
    Expanded(child: ListView(padding: const EdgeInsets.all(16), children: [
      _InfoCard(icon: Icons.person_outline, title: user['name']?.toString() ?? 'University user', description: 'Username: ${user['username']}\nRole: ${user['role'].toString().replaceAll('_', ' ')}\nDepartment: ${user['department'] ?? 'Not set'}'),
      const _InfoCard(icon: Icons.verified_user_outlined, title: 'Account source', description: 'This profile comes from the local development API. Update account details through an authorized administrator.'),
    ])),
  ]);
}

class _SubpageHeader extends StatelessWidget {
  const _SubpageHeader({required this.title, required this.onBack}); final String title; final VoidCallback onBack;
  @override
  Widget build(BuildContext context) => Padding(padding: const EdgeInsets.fromLTRB(8, 8, 16, 8), child: Row(children: [IconButton(onPressed: onBack, icon: const Icon(Icons.arrow_back), tooltip: 'Back to more services'), Text(title, style: Theme.of(context).textTheme.titleLarge?.copyWith(color: navy, fontWeight: FontWeight.bold))]));
}

class _MenuCard extends StatelessWidget {
  const _MenuCard({required this.icon, required this.title, required this.subtitle, required this.onTap}); final IconData icon; final String title; final String subtitle; final VoidCallback onTap;
  @override
  Widget build(BuildContext context) => Card(child: ListTile(leading: Icon(icon, color: blue, size: 28), title: Text(title, style: const TextStyle(fontWeight: FontWeight.w700)), subtitle: Text(subtitle), trailing: const Icon(Icons.chevron_right), onTap: onTap));
}
class _InfoCard extends StatelessWidget {
  const _InfoCard({required this.icon, required this.title, required this.description, this.action}); final IconData icon; final String title; final String description; final Widget? action;
  @override
  Widget build(BuildContext context) => Card(child: Padding(padding: const EdgeInsets.all(18), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Row(children: [Icon(icon, color: blue), const SizedBox(width: 12), Expanded(child: Text(title, style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 17)))]), const SizedBox(height: 9), Text(description, style: const TextStyle(height: 1.45)), if (action != null) action!])));
}
