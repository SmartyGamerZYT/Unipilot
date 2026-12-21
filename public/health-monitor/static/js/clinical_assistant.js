/**
 * AURA Wellness: Clinical Assistant AI Chatbot Controller
 * Interactive chatbot that explains screening scores, identifies weak areas,
 * answers assessment questions, and provides personalized recommendations.
 */

class ClinicalAssistantManager {
  constructor() {
    this.history = [];
    this.isTyping = false;
    this.messagesContainer = null;
    this.chatInput = null;
    this.chatForm = null;
    this.init();
  }

  init() {
    const start = () => {
      this.cacheElements();
      this.bindEvents();
      this.sendInitialWelcomeMessage();
    };

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', start);
    } else {
      start();
    }
  }

  cacheElements() {
    this.messagesContainer = document.getElementById('chat-messages');
    this.chatInput = document.getElementById('chat-input');
    this.chatForm = document.getElementById('chat-input-form');
  }

  bindEvents() {
    // 1. Intercept Form Submit: PREVENT default page reload / navigating back to Face Emotion tab
    if (this.chatForm) {
      this.chatForm.addEventListener('submit', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.handleSendMessage();
      });
    }

    // 2. Input Enter Key Handler
    if (this.chatInput) {
      this.chatInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          this.handleSendMessage();
        }
      });
    }

    // 3. Clear Chat Button
    const clearBtn = document.getElementById('btn-clear-chat');
    if (clearBtn) {
      clearBtn.addEventListener('click', (e) => {
        e.preventDefault();
        this.clearChat();
      });
    }

    // 4. Quick Suggested Query Pills in sidebar
    const promptPills = document.querySelectorAll('.prompt-pill-btn');
    promptPills.forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const query = btn.dataset.query;
        if (query) {
          this.sendPrompt(query);
        }
      });
    });
  }

  sendInitialWelcomeMessage() {
    if (!this.messagesContainer) {
      this.messagesContainer = document.getElementById('chat-messages');
    }
    if (!this.messagesContainer) return;

    const role = window.screenersManager ? window.screenersManager.selectedRole : 'student';
    const roleUpper = role.charAt(0).toUpperCase() + role.slice(1);

    this.messagesContainer.innerHTML = `
      <div class="chat-bubble bot">
        <div class="avatar-icon">A</div>
        <div class="chat-bubble-content">
          <div style="font-size: 0.75rem; font-weight: 700; color: var(--primary); margin-bottom: 0.35rem;">AURA Clinical Assistant</div>
          <p style="margin: 0 0 0.65rem 0;">Hello! I am your <strong>Clinical Assistant AI</strong>. I can interpret your PHQ-9, GAD-7, and PSS-10 scores, identify primary strain drivers, and suggest personalized, evidence-based coping strategies for your <strong>${roleUpper}</strong> context.</p>
          <div style="display: flex; gap: 0.45rem; flex-wrap: wrap; margin-top: 0.5rem;">
            <button type="button" class="btn-action-chip" onclick="window.clinicalAssistant.sendPrompt('Explain my assessment scores')">📋 Explain My Scores</button>
            <button type="button" class="btn-action-chip" onclick="window.clinicalAssistant.sendPrompt('What are my weak areas?')">🎯 Identify Weak Areas</button>
            <button type="button" class="btn-action-chip" onclick="window.clinicalAssistant.sendPrompt('Give me personalized recommendations')">🌿 Get Coping Plan</button>
            <button type="button" class="btn-action-chip" onclick="window.clinicalAssistant.sendPrompt('How do I compare with others?')">📊 Compare Benchmarks</button>
          </div>
        </div>
      </div>
    `;
  }

  sendPrompt(promptText) {
    if (!this.chatInput) {
      this.chatInput = document.getElementById('chat-input');
    }
    if (this.chatInput) {
      this.chatInput.value = promptText;
      this.chatInput.focus();
    }
    this.handleSendMessage();
  }

  async handleSendMessage() {
    if (!this.chatInput) {
      this.chatInput = document.getElementById('chat-input');
    }
    if (!this.chatInput) return;

    const message = this.chatInput.value.trim();
    if (!message || this.isTyping) return;

    // Clear input field immediately
    this.chatInput.value = '';

    // Append user message bubble to chat container
    this.appendMessage('user', message);

    // Show typing animation
    this.setTypingIndicator(true);

    // Prepare payload with screener answers & role context
    const screenerData = window.screenersManager ? window.screenersManager.getPayload() : {};
    const profileRole = window.screenersManager ? window.screenersManager.selectedRole : 'student';

    try {
      const response = await fetch('/api/health-monitor/api/clinical-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: message,
          screener_data: screenerData,
          profile_role: profileRole,
          history: this.history
        })
      });

      const data = await response.json();
      this.setTypingIndicator(false);

      if (data.reply) {
        this.appendMessage('bot', data.reply, data.suggested_actions);
        this.history.push({ user: message, assistant: data.reply });
      }
    } catch (err) {
      console.error('Error fetching clinical assistant response:', err);
      this.setTypingIndicator(false);
      this.appendMessage('bot', '⚠️ Sorry, I encountered an error connecting to the clinical intelligence server. Please try again.');
    }
  }

  appendMessage(sender, text, suggestedActions = []) {
    if (!this.messagesContainer) {
      this.messagesContainer = document.getElementById('chat-messages');
    }
    if (!this.messagesContainer) return;

    const isUser = (sender === 'user');
    const formattedText = this.formatMarkdownText(text);

    let actionsHtml = '';
    if (suggestedActions && suggestedActions.length > 0) {
      actionsHtml += `<div class="chat-actions-bar" style="display: flex; gap: 0.45rem; flex-wrap: wrap; margin-top: 0.75rem; padding-top: 0.65rem; border-top: 1px solid var(--border-color);">`;
      suggestedActions.forEach(act => {
        if (act.query) {
          const safeQuery = act.query.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
          actionsHtml += `<button type="button" class="btn-action-chip" onclick="window.clinicalAssistant.sendPrompt('${safeQuery}')">${act.label}</button>`;
        } else if (act.action && act.action.startsWith('tab:')) {
          const tabName = act.action.replace('tab:', '');
          actionsHtml += `<button type="button" class="btn-action-chip highlight" onclick="window.appController.switchTab('${tabName}')">${act.label}</button>`;
        } else if (act.action && act.action.startsWith('tel:')) {
          actionsHtml += `<a href="${act.action}" class="btn-action-chip urgent" style="text-decoration:none;">${act.label}</a>`;
        }
      });
      actionsHtml += `</div>`;
    }

    const messageDiv = document.createElement('div');
    messageDiv.className = `chat-bubble ${isUser ? 'user' : 'bot'}`;
    messageDiv.innerHTML = `
      <div class="avatar-icon">${isUser ? '👤' : 'A'}</div>
      <div class="chat-bubble-content">
        ${!isUser ? '<div style="font-size: 0.75rem; font-weight: 700; color: var(--primary); margin-bottom: 0.25rem;">AURA Clinical Assistant</div>' : ''}
        <div class="chat-text-body" style="word-break: break-word;">${formattedText}</div>
        ${actionsHtml}
      </div>
    `;

    this.messagesContainer.appendChild(messageDiv);
    this.messagesContainer.scrollTop = this.messagesContainer.scrollHeight;
  }

  setTypingIndicator(show) {
    this.isTyping = show;
    if (!this.messagesContainer) {
      this.messagesContainer = document.getElementById('chat-messages');
    }
    if (!this.messagesContainer) return;

    let indicator = this.messagesContainer.querySelector('.chat-bubble.typing');

    if (show) {
      if (!indicator) {
        indicator = document.createElement('div');
        indicator.className = 'chat-bubble bot typing';
        indicator.innerHTML = `
          <div class="avatar-icon">A</div>
          <div class="chat-bubble-content">
            <div class="typing-dots">
              <span></span><span></span><span></span>
            </div>
          </div>
        `;
        this.messagesContainer.appendChild(indicator);
        this.messagesContainer.scrollTop = this.messagesContainer.scrollHeight;
      }
    } else {
      if (indicator) {
        indicator.remove();
      }
    }
  }

  formatMarkdownText(str) {
    if (!str) return '';
    let html = str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');

    // Convert bold **text**
    html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    // Convert italic *text*
    html = html.replace(/\*(.*?)\*/g, '<em>$1</em>');
    // Convert line breaks
    html = html.replace(/\n/g, '<br/>');

    return html;
  }

  clearChat() {
    this.history = [];
    if (!this.messagesContainer) {
      this.messagesContainer = document.getElementById('chat-messages');
    }
    if (this.messagesContainer) {
      this.messagesContainer.innerHTML = '';
      this.sendInitialWelcomeMessage();
    }
    if (window.showToast) {
      window.showToast('Chat history cleared.', 'info');
    }
  }
}

window.clinicalAssistant = new ClinicalAssistantManager();
