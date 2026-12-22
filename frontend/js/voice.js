'use strict';
function setupVoice(lookup, narration) {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (Recognition && window.isSecureContext) {
    const mic = el('mic');
    mic.hidden = false;
    mic.title = 'Speak in English. Your browser may send audio online.';
    mic.onclick = () => {
      if (!mic.dataset.permitted) {
        if (!confirm('Your browser may send audio to an online speech service. Continue?')) return;
        mic.dataset.permitted = 'yes';
      }
      const recognition = new Recognition();
      recognition.lang = 'en-US';
      mic.disabled = true;
      el('message').textContent = 'Listening…';
      recognition.onresult = (e) => {
        el('query').value = e.results[0][0].transcript;
        lookup(el('query').value);
      };
      recognition.onerror = () => {
        el('message').textContent =
          'Could not hear you. Check microphone access or type your search.';
      };
      recognition.onend = () => {
        mic.disabled = false;
        if (el('message').textContent === 'Listening…')
          el('message').textContent = 'Please speak again or type your search.';
      };
      try {
        recognition.start();
      } catch {
        recognition.onerror();
        recognition.onend();
      }
    };
  }
  if (window.speechSynthesis) {
    const speech = window.speechSynthesis;
    el('speak').hidden = false;
    el('speak').onclick = () => {
      if (speech.speaking) {
        speech.cancel();
        return;
      }
      const voice = speech.getVoices().find((v) => v.lang.startsWith('en'));
      const msg = new SpeechSynthesisUtterance(narration());
      msg.lang = 'en-US';
      if (voice) msg.voice = voice;
      msg.onstart = () => {
        el('speak').textContent = 'Stop';
      };
      msg.onend = () => {
        el('speak').textContent = 'Listen';
      };
      msg.onerror = (e) => {
        msg.onend();
        if (!['canceled', 'interrupted'].includes(e.error))
          el('speechStatus').textContent =
            'Check that an English voice is available on this device.';
      };
      speech.speak(msg);
    };
  }
}
