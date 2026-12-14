import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bot, RotateCcw, Send } from 'lucide-react';
import { DemoNote } from '../components/UI.jsx';

const suggestions = [
  'How do I submit a complaint?',
  'Show my FYP milestones',
  'How does complaint tracking work?',
  'Where is supervisor feedback?'
];

function answerFor(question) {
  const text = question.toLowerCase();
  if (text.includes('submit') || text.includes('new complaint')) {
    return { text: 'Open the complaint form, choose a category and campus location, then review the details before saving the browser demo.', link: '/complaints/new', label: 'Open complaint form' };
  }
  if (text.includes('milestone') || text.includes('fyp')) {
    return { text: 'The FYP workspace shows the group overview. Use Project Milestones to see the example stages, dates and review status.', link: '/fyp/milestones', label: 'View FYP milestones' };
  }
  if (text.includes('track') || text.includes('status')) {
    return { text: 'Open My Complaints, choose a case, and review its sample status timeline. New cases stay in this browser demo.', link: '/complaints', label: 'Open My Complaints' };
  }
  if (text.includes('feedback') || text.includes('supervisor')) {
    return { text: 'Example supervisor comments are listed under FYP Documents & Feedback. They are local sample content, not an official academic record.', link: '/fyp/documents', label: 'Open Documents & Feedback' };
  }
  return { text: 'I can point you to complaint submission, complaint tracking, FYP milestones, or sample supervisor feedback. Choose one of the suggested questions to continue.', link: null, label: '' };
}

export default function AIAssistant() {
  const [draft, setDraft] = useState('');
  const [history, setHistory] = useState([]);

  function ask(question) {
    const text = question.trim();
    if (!text) return;
    setHistory(items => [...items, { id: `${Date.now()}-${items.length}`, question: text, answer: answerFor(text) }]);
    setDraft('');
  }

  function send(event) {
    event.preventDefault();
    ask(draft);
  }

  return <section className="view">
    <article className="content-card assistant-card">
      <div className="assistant-intro">
        <span className="assistant-icon"><Bot size={26} aria-hidden="true" /></span>
        <h2>How can I help you today?</h2>
        <DemoNote>Campus Help · scripted navigation guidance</DemoNote>
      </div>
      <div className="assistant-tools">
        <span className="assistant-demo-label">Sample guidance only</span>
        {history.length > 0 && <button className="text-action" type="button" onClick={() => setHistory([])}><RotateCcw size={15} aria-hidden="true" /> Clear conversation</button>}
      </div>
      <div className="suggestions" aria-label="Suggested questions">
        {suggestions.map(question => <button key={question} type="button" onClick={() => ask(question)}>{question}</button>)}
      </div>
      <div className="chat-log" aria-live="polite" aria-label="Conversation">
        {history.map(item => <div className="chat-turn" key={item.id}>
          <p className="message-preview user-message"><span className="message-label">You</span>{item.question}</p>
          <div className="message-preview assistant-message"><span className="message-label">Demo response · not AI generated</span><p>{item.answer.text}</p>{item.answer.link && <Link className="assistant-link" to={item.answer.link}>{item.answer.label}</Link>}</div>
        </div>)}
      </div>
      <form className="chat-compose" onSubmit={send}>
        <label className="sr-only" htmlFor="chat-input">Ask a University question</label>
        <input id="chat-input" value={draft} onChange={event => setDraft(event.target.value)} placeholder="Ask about complaints or FYP..." maxLength={500} />
        <button type="submit" aria-label="Send question" disabled={!draft.trim()}><Send size={17} aria-hidden="true" /></button>
      </form>
      <p className="assistant-note supporting-note">Your conversation stays in this page session. This helper does not call an AI model or send messages to the server.</p>
    </article>
  </section>;
}
