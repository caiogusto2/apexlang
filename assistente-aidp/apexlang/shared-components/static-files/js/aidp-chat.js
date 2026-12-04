/* Browser only talks to the authenticated APEX Ajax callback. */
(function () {
  'use strict';
  const MAX_LENGTH = 8000;
  function init() {
    const root = document.getElementById('aidp-chat');
    if (!root || root.dataset.initialized) return;
    root.dataset.initialized = 'true';
    const input = root.querySelector('#agent-message');
    const send = root.querySelector('#agent-send');
    const reset = root.querySelector('#agent-new');
    const log = root.querySelector('#agent-messages');
    const welcome = root.querySelector('#agent-welcome');
    const status = root.querySelector('#agent-status');
    const error = root.querySelector('#agent-error');
    const counter = root.querySelector('#agent-counter');
    let conversation = null;
    let busy = false;
    let liveMessage = null;

    function updateInput() {
      counter.textContent = input.value.length.toLocaleString('pt-BR') + ' / 8.000';
      input.style.height = 'auto';
      input.style.height = Math.min(input.scrollHeight, 160) + 'px';
      send.disabled = busy || !input.value.trim() || input.value.length > MAX_LENGTH;
    }
    function setBusy(value) {
      busy = value;
      root.dataset.agentState = value ? 'thinking' : 'idle';
      reset.disabled = value;
      // Keep the draft editable while a response is pending.
      root.setAttribute('aria-busy', String(value));
      status.textContent = value ? 'Aguardando o agente…' : 'Pronto para conversar';
      updateInput();
    }
    function showError(message) {
      error.textContent = message;
      error.hidden = false;
      status.textContent = 'Não foi possível concluir';
      root.dataset.agentState = 'error';
    }
    function request(action, message) {
      return new Promise(function (resolve, reject) {
        apex.server.process('AIDP_CHAT', { x01: action, x02: conversation || '', x03: message || '' }, {
          dataType: 'json', timeout: 135000,
          success: function (data) {
            if (data && data.ok === true) resolve(data);
            else reject(new Error(data && (data.message || data.error) ? (data.message || data.error) : 'Resposta inesperada. Recarregue a página e entre novamente, se necessário.'));
          },
          error: function (xhr, textStatus, errorThrown) {
            // APEX intercepts a top-level JSON `error` and routes it here,
            // even for HTTP 200. Preserve our legacy callback's safe message.
            let payload = xhr && xhr.responseJSON;
            if (!payload && xhr && typeof xhr.responseText === 'string') {
              try { payload = JSON.parse(xhr.responseText); } catch (_e) { /* Not JSON. */ }
            }
            if (payload && payload.ok === false && typeof (payload.message || payload.error) === 'string') {
              reject(new Error(payload.message || payload.error));
              return;
            }
            const knownErrors = [
              'Falha na autenticação OCI.', 'A identidade OCI não tem permissão',
              'Agente indisponível.', 'O agente está recebendo muitas solicitações.',
              'A conexão com o agente ainda não foi configurada.', 'Sua sessão expirou.',
              'Não foi possível concluir a solicitação. Informe a referência',
              'O agente retornou um formato de resposta inesperado.',
              'O agente não retornou uma resposta de texto.'
            ];
            if (textStatus === 'APEX' && typeof errorThrown === 'string' &&
                knownErrors.some(prefix => errorThrown.startsWith(prefix))) {
              reject(new Error(errorThrown));
              return;
            }
            let detail;
            if (textStatus === 'timeout') {
              detail = 'O tempo de espera terminou. A mensagem pode ter sido processada pelo agente; ela não será reenviada automaticamente.';
            } else if (textStatus === 'APEX') {
              detail = 'O APEX recusou a solicitação. Verifique a sessão e o processo AIDP_CHAT no Debug.';
            } else if (textStatus === 'parsererror') {
              detail = 'O APEX retornou uma resposta fora do formato JSON esperado. Verifique o processo AIDP_CHAT no Debug.';
            } else if (xhr && xhr.status) {
              detail = 'A chamada ao APEX falhou (HTTP ' + xhr.status + '). A mensagem não foi reenviada.';
            } else {
              detail = 'A comunicação foi interrompida. Verifique sua conexão e sua sessão APEX. A mensagem não foi reenviada.';
            }
            reject(new Error(detail));
          }
        });
      });
    }
    function addMessage(role, text) {
      welcome.hidden = true;
      const article = document.createElement('article');
      article.className = 'agent-message agent-message--' + role;
      const avatar = document.createElement('span');
      avatar.className = 'agent-avatar';
      avatar.setAttribute('aria-hidden', 'true');
      avatar.textContent = role === 'user' ? 'EU' : 'AI';
      const body = document.createElement('div');
      body.className = 'agent-message-body';
      const label = document.createElement('h3');
      label.textContent = role === 'user' ? 'Você' : 'Agente AIDP';
      const content = document.createElement('div');
      content.className = 'agent-message-text';
      content.textContent = text;
      body.append(label, content);
      article.append(avatar, body);
      log.appendChild(article);
      article.scrollIntoView({ block: 'nearest', behavior: 'auto' });
      return article;
    }
    async function submit() {
      const text = input.value.trim();
      if (busy || !text || text.length > MAX_LENGTH) return;
      error.hidden = true;
      setBusy(true);
      // Keep the draft until the server has accepted conversation initialization.
      try {
        if (!conversation) conversation = (await request('NEW')).conversation;
      } catch (e) {
        setBusy(false);
        showError(e.message);
        return;
      }
      input.value = '';
      updateInput();
      const userMessage = addMessage('user', text);
      liveMessage = addMessage('assistant', 'Consultando o agente…');
      liveMessage.classList.add('agent-message--pending');
      try {
        const response = await request('SEND', text);
        liveMessage.querySelector('.agent-message-text').textContent = response.reply;
        liveMessage.classList.remove('agent-message--pending');
        liveMessage.scrollIntoView({ block: 'nearest', behavior: 'auto' });
        const copy = document.createElement('button');
        copy.type = 'button';
        copy.className = 'agent-copy';
        copy.textContent = 'Copiar resposta';
        copy.addEventListener('click', async function () {
          try {
            await navigator.clipboard.writeText(response.reply);
            copy.textContent = 'Copiado';
            setTimeout(function () { copy.textContent = 'Copiar resposta'; }, 1800);
          } catch (_e) { showError('Não foi possível copiar. Selecione o texto da resposta para copiá-lo.'); }
        });
        liveMessage.querySelector('.agent-message-body').appendChild(copy);
        setBusy(false);
      } catch (e) {
        liveMessage.remove();
        userMessage.classList.add('agent-message--unconfirmed');
        const note = document.createElement('p');
        note.className = 'agent-delivery-note';
        note.textContent = 'Sem resposta confirmada';
        userMessage.querySelector('.agent-message-body').appendChild(note);
        // Preserve any draft the user typed while waiting.
        if (!input.value) input.value = text;
        setBusy(false);
        showError(e.message);
      }
      liveMessage = null;
    }
    send.addEventListener('click', submit);
    input.addEventListener('input', updateInput);
    input.addEventListener('keydown', function (event) {
      if (event.key === 'Enter' && !event.shiftKey && !event.isComposing &&
          window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
        event.preventDefault();
        submit();
      }
    });
    reset.addEventListener('click', async function () {
      if (busy) return;
      error.hidden = true;
      setBusy(true);
      try {
        const response = await request('NEW');
        conversation = response.conversation;
        log.replaceChildren();
        welcome.hidden = false;
        input.value = '';
        setBusy(false);
        status.textContent = 'Nova conversa iniciada';
      } catch (e) { setBusy(false); showError(e.message); }
    });
    root.querySelectorAll('[data-prompt]').forEach(function (button) {
      button.addEventListener('click', function () {
        input.value = button.dataset.prompt;
        updateInput();
        input.focus();
      });
    });
    updateInput();
  }
  window.aidpChat = { init: init };
})();
