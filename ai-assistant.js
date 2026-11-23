// ==========================================================================
// ANTAM MRD-MRE DASHBOARD — AI ASSISTANT MODULE
// TTS + Lipsync via wawa-lipsync + SVG mouth overlay
// ==========================================================================

const AI_ASSISTANT = (() => {
  let isOpen = false;
  let isRecording = false;
  let recognition = null;
  let chatHistory = [];
  let pendingImage = null;
  let pendingImageName = null;
  let lipsyncManager = null;
  let ttsAudio = null;
  let isSpeaking = false;
  let currentViseme = 0;
  let animFrameId = null;
  let wakeRecognition = null;
  let isWakeListening = false;
  let isWakeWordRunning = false;

  const MASCOT_IMG = 'assets/AI/DARO AI.png';

  // SVG mouth shapes mapped to viseme intensity (0-1)
  const MOUTH_SHAPES = {
    closed: 'M 18,32 Q 25,33 32,32',
    slight: 'M 16,31 Q 25,36 34,31',
    mid: 'M 15,30 Q 25,40 35,30',
    open: 'M 14,28 Q 25,44 36,28',
    wide: 'M 13,27 Q 25,47 37,27',
  };

  function el(id) { return document.getElementById(id); }

  function init() {
    renderFloatingButton();
    renderChatPanel();
    setupSpeechRecognition();
    setupWakeWordDetection();
    loadHistory();
    setup3DMascots();
    startLipsyncLoop();
  }

  // ---- Lipsync Engine ----
  async function initLipsync() {
    if (lipsyncManager) return;
    try {
      const mod = await import('https://cdn.jsdelivr.net/npm/wawa-lipsync@0.0.4/+esm');
      lipsyncManager = new mod.Lipsync();
    } catch (e) {
      console.warn('wawa-lipsync not available, using fallback amplitude analysis');
      lipsyncManager = null;
    }
  }

  function startLipsyncLoop() {
    function loop() {
      animFrameId = requestAnimationFrame(loop);
      if (!isSpeaking) {
        updateMouthSVG(0);
        return;
      }
      if (lipsyncManager) {
        lipsyncManager.processAudio();
        currentViseme = lipsyncManager.viseme || 0;
      }
      updateMouthSVG(currentViseme);
    }
    loop();
  }

  function updateMouthSVG(v) {
    const mouths = document.querySelectorAll('.mascot-mouth-path');
    mouths.forEach(path => {
      let shape;
      if (v < 0.1) shape = MOUTH_SHAPES.closed;
      else if (v < 0.3) shape = MOUTH_SHAPES.slight;
      else if (v < 0.5) shape = MOUTH_SHAPES.mid;
      else if (v < 0.7) shape = MOUTH_SHAPES.open;
      else shape = MOUTH_SHAPES.wide;
      path.setAttribute('d', shape);
      path.style.strokeWidth = v < 0.1 ? '1' : '1.5';
      path.style.fill = v < 0.3 ? 'transparent' : 'rgba(80,20,20,0.7)';
    });

    // Add body animation class
    const containers = document.querySelectorAll('.mascot-3d-container');
    containers.forEach(c => {
      if (v > 0.15) c.classList.add('speaking');
      else c.classList.remove('speaking');
    });
  }

  async function speakText(text) {
    if (!text || text.length < 2) return;
    const cleanText = text.replace(/<[^>]*>/g, '').replace(/[*_`#]/g, '').replace(/\n/g, '. ').substring(0, 500);

    await initLipsync();

    const synth = window.speechSynthesis;
    let voices = synth.getVoices();

    // Fallback: wait briefly if voices are not yet loaded
    if (voices.length === 0) {
      await new Promise(res => {
        synth.onvoiceschanged = () => { res(); };
        setTimeout(res, 500); // timeout after 500ms
      });
      voices = synth.getVoices();
    }

    // Use Web Speech API SpeechSynthesis with MediaStream workaround for lipsync
    return new Promise((resolve) => {
      synth.cancel();
      const utter = new SpeechSynthesisUtterance(cleanText);
      utter.lang = 'id-ID';
      utter.rate = 1.0;
      utter.pitch = 1.0; // Reverted to male/default pitch

      // 1. Prioritize Male Indonesian Voice (e.g., Microsoft Andika, or names with 'male')
      let idVoice = voices.find(v =>
        (v.lang.replace('_', '-').toLowerCase().startsWith('id') || v.name.toLowerCase().includes('indonesia')) &&
        (v.name.toLowerCase().includes('andika') || v.name.toLowerCase().includes('male'))
      );

      // 2. Fallback: Any Indonesian voice that is NOT female (avoid Microsoft Gadis)
      if (!idVoice) {
        idVoice = voices.find(v =>
          (v.lang.replace('_', '-').toLowerCase().startsWith('id') || v.name.toLowerCase().includes('indonesia')) &&
          !(v.name.toLowerCase().includes('gadis') || v.name.toLowerCase().includes('female'))
        );
      }

      // 3. Fallback: Any Indonesian voice
      if (!idVoice) {
        idVoice = voices.find(v =>
          v.lang.replace('_', '-').toLowerCase().startsWith('id') || v.name.toLowerCase().includes('indonesia')
        );
      }

      if (idVoice) utter.voice = idVoice;

      // Fallback: use SpeechSynthesis boundary events for lipsync
      let fallbackInterval = null;

      utter.onstart = () => {
        isSpeaking = true;
        // If no wawa-lipsync, simulate viseme from speech events
        if (!lipsyncManager) {
          fallbackInterval = setInterval(() => {
            currentViseme = 0.2 + Math.random() * 0.6;
          }, 80);
        }
      };

      utter.onboundary = (e) => {
        if (!lipsyncManager && e.name === 'word') {
          currentViseme = 0.4 + Math.random() * 0.5;
          setTimeout(() => { currentViseme = 0.1 + Math.random() * 0.2; }, 150);
        }
      };

      utter.onend = () => {
        isSpeaking = false;
        currentViseme = 0;
        if (fallbackInterval) clearInterval(fallbackInterval);
        resolve();
      };

      utter.onerror = () => {
        isSpeaking = false;
        currentViseme = 0;
        if (fallbackInterval) clearInterval(fallbackInterval);
        resolve();
      };

      synth.speak(utter);
    });
  }

  function stopSpeaking() {
    window.speechSynthesis?.cancel();
    isSpeaking = false;
    currentViseme = 0;
  }

  // ---- SVG Mouth Overlay HTML ----
  function getMouthSVG(cls = '') {
    return `<svg class="mascot-mouth-svg ${cls}" viewBox="0 0 50 50" xmlns="http://www.w3.org/2000/svg">
      <path class="mascot-mouth-path" d="${MOUTH_SHAPES.closed}" stroke="#8B4513" stroke-width="1" fill="transparent" stroke-linecap="round"/>
    </svg>`;
  }

  // ---- 3D Mascot Setup ----
  function setup3DMascots() {
    setupMascot3D('ai-mascot-fab', { enableMouseTrack: true, enableClick: true });
    setupMascot3D('ai-mascot-header', { enableMouseTrack: false, enableClick: true });
    setupMascot3D('ai-mascot-welcome', { enableMouseTrack: true, enableClick: true, enableFloat: true });
  }

  function setupMascot3D(containerId, opts = {}) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const img = container.querySelector('.mascot-3d-img');
    if (!img) return;

    let rotX = 0, rotY = 0, targetRotX = 0, targetRotY = 0;
    let scale = 1, targetScale = 1;
    let floatOffset = 0;
    let clickSpin = 0;

    if (opts.enableMouseTrack) {
      document.addEventListener('mousemove', (e) => {
        const rect = container.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        targetRotY = ((e.clientX - cx) / (window.innerWidth / 2)) * 25;
        targetRotX = -((e.clientY - cy) / (window.innerHeight / 2)) * 15;
      });
    }

    container.addEventListener('mouseenter', () => { targetScale = 1.12; });
    container.addEventListener('mouseleave', () => { targetScale = 1; targetRotX = 0; targetRotY = 0; });

    if (opts.enableClick) {
      container.addEventListener('click', () => {
        clickSpin += 360;
        targetScale = 1.2;
        setTimeout(() => { targetScale = 1; }, 300);
        createParticleBurst(container);
      });
    }

    function animate() {
      requestAnimationFrame(animate);
      const t = performance.now() * 0.001;
      rotX += (targetRotX - rotX) * 0.08;
      rotY += (targetRotY + clickSpin - rotY) * 0.06;
      scale += (targetScale - scale) * 0.1;
      if (clickSpin > 0.5) clickSpin *= 0.96; else clickSpin = 0;
      if (opts.enableFloat) floatOffset = Math.sin(t * 2) * 6;
      const idleY = Math.sin(t * 1.5) * 3;
      const idleX = Math.cos(t * 1.2) * 2;
      img.style.transform = `perspective(800px) translateY(${floatOffset}px) rotateX(${rotX + idleX}deg) rotateY(${rotY + idleY}deg) scale(${scale})`;
    }
    animate();
  }

  function createParticleBurst(container) {
    const colors = ['#ffd700', '#ff8c00', '#00ffff', '#ff5500', '#ffffff'];
    for (let i = 0; i < 12; i++) {
      const p = document.createElement('div');
      p.className = 'mascot-particle';
      const angle = (i / 12) * Math.PI * 2;
      const dist = 40 + Math.random() * 30;
      p.style.setProperty('--px', Math.cos(angle) * dist + 'px');
      p.style.setProperty('--py', Math.sin(angle) * dist + 'px');
      p.style.background = colors[Math.floor(Math.random() * colors.length)];
      container.appendChild(p);
      setTimeout(() => p.remove(), 700);
    }
  }

  // ---- Render UI ----
  function renderFloatingButton() {
    const btn = document.createElement('button');
    btn.id = 'ai-fab';
    btn.className = 'ai-fab';
    btn.innerHTML = `<div id="ai-mascot-fab" class="mascot-3d-container mascot-fab-size">
        <img src="${MASCOT_IMG}" alt="DARO" class="mascot-3d-img" draggable="false" />
        ${getMouthSVG('mouth-fab')}
      </div><span class="ai-fab-pulse"></span><div class="ai-fab-glow-ring"></div>`;
    btn.onclick = togglePanel;
    btn.title = 'DARO - Asisten AI Dashboard';
    const appPage = document.getElementById('app-page');
    if (appPage) {
      appPage.appendChild(btn);
    } else {
      document.body.appendChild(btn);
    }
  }

  function getWelcomeHTML() {
    return `<div class="ai-welcome">
        <div class="ai-welcome-icon-container">
          <div id="ai-mascot-welcome" class="mascot-3d-container mascot-welcome-size">
            <img src="${MASCOT_IMG}" alt="DARO" class="mascot-3d-img" draggable="false" />
            ${getMouthSVG('mouth-welcome')}
            <div class="mascot-shadow"></div>
          </div>
        </div>
        <h3>Halo! Saya DARO</h3>
        <p>Saya adalah Asisten AI anda.<br>Data atau laporan apa yang ingin anda analisis hari ini?</p>
        <div class="ai-suggestions">
          <button class="ai-suggest-btn" onclick="AI_ASSISTANT.sendSuggestion('Berapa total pekerjaan per stream?')">📊 Total pekerjaan per stream</button>
          <button class="ai-suggest-btn" onclick="AI_ASSISTANT.sendSuggestion('Pekerjaan mana yang prioritas tinggi?')">⚠️ Pekerjaan prioritas tinggi</button>
          <button class="ai-suggest-btn" onclick="AI_ASSISTANT.sendSuggestion('Ringkasan status pekerjaan saat ini')">📋 Ringkasan status</button>
          <button class="ai-suggest-btn" onclick="AI_ASSISTANT.sendSuggestion('Analisis progress dan timeline')">📅 Analisis progress</button>
        </div>
      </div>`;
  }

  function renderChatPanel() {
    const panel = document.createElement('div');
    panel.id = 'ai-panel';
    panel.className = 'ai-panel hidden';
    panel.innerHTML = `
      <div class="ai-panel-header">
        <div class="ai-panel-brand">
          <div class="ai-avatar-ring">
            <div id="ai-mascot-header" class="mascot-3d-container mascot-header-size">
              <img src="${MASCOT_IMG}" alt="DARO" class="mascot-3d-img" draggable="false" />
              ${getMouthSVG('mouth-header')}
            </div>
          </div>
          <div>
            <div class="ai-panel-title">DARO</div>
            <div class="ai-panel-sub">Asisten AI Data Dashboard</div>
          </div>
        </div>
        <div class="ai-panel-actions">
          <button class="ai-tts-toggle" id="ai-tts-toggle" onclick="AI_ASSISTANT.toggleTTS()" title="Text-to-Speech">🔊</button>
          <button class="ai-clear-btn" onclick="AI_ASSISTANT.clearChat()" title="Bersihkan chat">🗑️</button>
          <button class="ai-close-btn" onclick="AI_ASSISTANT.togglePanel()" title="Tutup">✕</button>
        </div>
      </div>
      <div class="ai-chat-body" id="ai-chat-body">${getWelcomeHTML()}</div>
      <div class="ai-image-preview hidden" id="ai-image-preview">
        <img id="ai-preview-img" src="" alt="Preview" />
        <button class="ai-preview-remove" onclick="AI_ASSISTANT.removeImage()">✕</button>
        <span class="ai-preview-label" id="ai-preview-label">gambar.png</span>
      </div>
      <div class="ai-input-area">
        <div class="ai-input-row">
          <label class="ai-attach-btn" for="ai-file-input" title="Upload gambar">📎</label>
          <input type="file" id="ai-file-input" accept="image/*" style="display:none" onchange="AI_ASSISTANT.handleImageUpload(event)" />
          <input type="text" id="ai-text-input" class="ai-text-input" placeholder="Tanyakan sesuatu tentang dashboard..." onkeydown="if(event.key==='Enter')AI_ASSISTANT.sendMessage()" />
          <button class="ai-voice-btn" id="ai-voice-btn" onclick="AI_ASSISTANT.toggleVoice()" title="Input suara"><span id="ai-voice-icon">🎤</span></button>
          <button class="ai-send-btn" id="ai-send-btn" onclick="AI_ASSISTANT.sendMessage()" title="Kirim">➤</button>
        </div>
        <div class="ai-voice-status hidden" id="ai-voice-status"><span class="ai-voice-dot"></span><span>Mendengarkan... Bicara sekarang</span></div>
      </div>`;
    const appPage = document.getElementById('app-page');
    if (appPage) {
      appPage.appendChild(panel);
    } else {
      document.body.appendChild(panel);
    }
  }

  // ---- TTS Toggle ----
  let ttsEnabled = true;
  function toggleTTS() {
    ttsEnabled = !ttsEnabled;
    const btn = el('ai-tts-toggle');
    if (btn) {
      btn.textContent = ttsEnabled ? '🔊' : '🔇';
      btn.title = ttsEnabled ? 'TTS Aktif' : 'TTS Nonaktif';
    }
    if (!ttsEnabled) stopSpeaking();
    if (typeof showToast === 'function') showToast(ttsEnabled ? 'Text-to-Speech diaktifkan' : 'Text-to-Speech dinonaktifkan', 'success');
  }

  // ---- Panel Toggle ----
  function togglePanel() {
    isOpen = !isOpen;
    const panel = el('ai-panel');
    const fab = el('ai-fab');
    if (isOpen) {
      panel.classList.remove('hidden');
      panel.classList.add('ai-panel-enter');
      fab.classList.add('ai-fab-active');
      setTimeout(() => el('ai-text-input')?.focus(), 350);
    } else {
      panel.classList.add('hidden');
      panel.classList.remove('ai-panel-enter');
      fab.classList.remove('ai-fab-active');
      stopRecording();
      stopSpeaking();
    }
  }

  // ---- Speech Recognition ----
  function setupSpeechRecognition() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return;
    recognition = new SR();
    recognition.lang = 'id-ID';
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.onresult = (event) => {
      let transcript = '';
      for (let i = event.resultIndex; i < event.results.length; i++) transcript += event.results[i][0].transcript;
      const input = el('ai-text-input');
      if (input) input.value = transcript;
      if (event.results[event.resultIndex].isFinal) { stopRecording(); sendMessage(true); }
    };
    recognition.onerror = () => stopRecording();
    recognition.onend = () => stopRecording();
  }

  function setupWakeWordDetection() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return;
    wakeRecognition = new SR();
    wakeRecognition.lang = 'id-ID';
    wakeRecognition.continuous = true;
    wakeRecognition.interimResults = true;

    wakeRecognition.onstart = () => { isWakeWordRunning = true; };
    wakeRecognition.onend = () => {
      isWakeWordRunning = false;
      if (isWakeListening && !isRecording) {
        setTimeout(() => { try { wakeRecognition.start(); } catch (e) { } }, 300);
      }
    };
    wakeRecognition.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'audio-capture') {
        isWakeListening = false;
        console.error('Wake Word Error: Microphone access is blocked by browser or MS Teams (Iframe/Manifest issue).', e.error);
        if (typeof showToast === 'function') {
          showToast('Izin mikrofon diblokir. Wake Word DARO dinonaktifkan.', 'warning');
        }
      }
    };

    wakeRecognition.onresult = (event) => {
      if (isRecording) return;
      let transcript = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript.toLowerCase();
      }

      // Merespons jika dipanggil "DARO" atau kalimat apapun yang mengandung "DARO" (juga mendeteksi "dara" atau "daru" jika salah dengar)
      if (transcript.includes('daro') || transcript.includes('dara') || transcript.includes('daru')) {
        const appPage = document.getElementById('app-page');
        if (appPage && appPage.classList.contains('hidden')) return;

        wakeRecognition.stop();
        if (!isOpen) togglePanel();
        stopSpeaking();

        // Bersihkan transcript dari kata panggilan untuk melihat apakah ada perintah lanjutan
        let commandText = transcript
          .replace(/daro/g, '')
          .replace(/dara/g, '')
          .replace(/daru/g, '')
          .replace(/halo/g, '')
          .replace(/hai/g, '')
          .trim();

        if (commandText.length > 3) {
          // Jika ada perintah (misal: "Daro, berapa total pekerjaan?"), langsung proses
          const input = el('ai-text-input');
          if (input) input.value = commandText;
          sendMessage(true); // Proses pesan dan re-trigger mic setelahnya
        } else {
          // Jika hanya memanggil nama (misal: "Daro!")
          addMessage('assistant', 'Ya, ada yang bisa saya bantu? Silakan bicara.');
          if (ttsEnabled) {
            speakText('Ya, ada yang bisa saya bantu? Silakan bicara.').then(() => {
              if (!isRecording) startRecording();
            });
          } else {
            startRecording();
          }
        }
      }
    };

    isWakeListening = true;
    setTimeout(() => { try { wakeRecognition.start(); } catch (e) { } }, 1000);
  }

  function toggleVoice() {
    if (!recognition) { showToast('Browser tidak mendukung input suara.', 'error'); return; }
    isRecording ? stopRecording() : startRecording();
  }
  function startRecording() {
    if (!recognition) return;
    if (wakeRecognition && isWakeWordRunning) {
      try { wakeRecognition.stop(); } catch (e) { }
    }
    isRecording = true; recognition.start();
    el('ai-voice-btn')?.classList.add('ai-voice-active');
    el('ai-voice-status')?.classList.remove('hidden');
    el('ai-voice-icon').textContent = '⏹️';
  }
  function stopRecording() {
    if (!recognition) return;
    isRecording = false; try { recognition.stop(); } catch (e) { }
    el('ai-voice-btn')?.classList.remove('ai-voice-active');
    el('ai-voice-status')?.classList.add('hidden');
    el('ai-voice-icon').textContent = '🎤';

    if (isWakeListening && !isWakeWordRunning) {
      setTimeout(() => { try { wakeRecognition.start(); } catch (e) { } }, 500);
    }
  }

  // ---- Image Upload ----
  function handleImageUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { showToast('Hanya file gambar yang didukung.', 'error'); return; }
    if (file.size > 10 * 1024 * 1024) { showToast('Ukuran gambar maksimal 10MB.', 'error'); return; }
    const reader = new FileReader();
    reader.onload = (e) => {
      pendingImage = e.target.result; pendingImageName = file.name;
      el('ai-preview-img').src = pendingImage;
      el('ai-preview-label').textContent = file.name;
      el('ai-image-preview')?.classList.remove('hidden');
    };
    reader.readAsDataURL(file); event.target.value = '';
  }
  function removeImage() { pendingImage = null; pendingImageName = null; el('ai-image-preview')?.classList.add('hidden'); }

  // ---- Dashboard Context ----
  function buildDashboardContext() {
    const tasks = (typeof db !== 'undefined') ? db.tasks : [];
    const users = (typeof db !== 'undefined') ? db.users : [];
    const currentUser = (typeof db !== 'undefined') ? db.currentUser : null;
    const streams = ['Nikel', 'Emas', 'Bauksit', 'Geoteknik', 'GGD'];
    const counts = {}; const statusCounts = { Perencanaan: 0, Berjalan: 0, Review: 0, Selesai: 0, Tertunda: 0 };
    const priorityCounts = { Tinggi: 0, Kritis: 0, Normal: 0, Rendah: 0 };
    streams.forEach(s => { counts[s] = 0; });
    tasks.forEach(t => {
      if (counts[t.stream] !== undefined) counts[t.stream]++;
      if (statusCounts[t.status] !== undefined) statusCounts[t.status]++;
      if (priorityCounts[t.priority] !== undefined) priorityCounts[t.priority]++;
    });
    let taskDetails = tasks.map(t => ({ nama: t.name, stream: t.stream, status: t.status, prioritas: t.priority || 'Normal', lokasi: t.location || '-', nomor_lk: t.lkNumber || '-', pic: t.pic?.name || '-', progress: t.progress + '%', mulai: t.start, target_selesai: t.end }));
    let userSummary = users.map(u => ({ nama: u.name, email: u.email, jabatan: u.position, stream: u.stream, role: u.role || 'user' }));
    return `=== KONTEKS DASHBOARD ANTAM MRD-MRE ===\nTanggal: ${new Date().toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}\nUser: ${currentUser ? currentUser.name : '-'}\nTotal Pekerjaan: ${tasks.length}\nPer Stream: ${streams.map(s => s + ': ' + counts[s]).join(', ')}\nPer Status: ${Object.entries(statusCounts).map(([k, v]) => k + ': ' + v).join(', ')}\nPer Prioritas: ${Object.entries(priorityCounts).map(([k, v]) => k + ': ' + v).join(', ')}\nTotal Pengguna: ${users.length}\nDETAIL PEKERJAAN:\n${JSON.stringify(taskDetails, null, 2)}\nDAFTAR PENGGUNA:\n${JSON.stringify(userSummary, null, 2)}\n=== AKHIR KONTEKS ===`;
  }

  // ---- Send Message ----
  async function sendMessage(isVoice = false) {
    const input = el('ai-text-input');
    const text = input?.value.trim();
    if (!text && !pendingImage) return;
    stopSpeaking();
    addMessage('user', text, pendingImage, pendingImageName);
    const payload = {
      message: text || 'Analisis gambar ini dalam konteks dashboard ANTAM MRD-MRE.',
      context: buildDashboardContext(),
      history: chatHistory.slice(-6).map(m => ({ role: m.role, text: m.text })),
    };
    if (pendingImage) payload.image = pendingImage;
    input.value = ''; removeImage();
    const typingId = showTyping();
    try {
      const response = await fetch('/api/ai-chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      removeTyping(typingId);
      if (!response.ok) { const err = await response.json().catch(() => ({})); throw new Error(err.error || 'Gagal menghubungi AI server'); }
      const data = await response.json();
      addMessage('assistant', data.reply);
      if (ttsEnabled) {
        await speakText(data.reply);
      }
      if (isVoice === true && isOpen && !isRecording) {
        startRecording();
      }
    } catch (err) {
      removeTyping(typingId);
      addMessage('assistant', '⚠️ Maaf, terjadi kesalahan: ' + err.message);
      if (isVoice === true && isOpen && !isRecording) {
        startRecording();
      }
    }
  }

  function sendSuggestion(text) { const input = el('ai-text-input'); if (input) input.value = text; sendMessage(); }

  // ---- Chat UI ----
  function addMessage(role, text, image, imageName) {
    const body = el('ai-chat-body');
    const welcome = body.querySelector('.ai-welcome');
    if (welcome) welcome.remove();
    chatHistory.push({ role, text, time: Date.now() }); saveHistory();
    const msgDiv = document.createElement('div');
    msgDiv.className = `ai-msg ai-msg-${role}`;
    const timeStr = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    let content = '';
    if (role === 'user') content += `<div class="ai-msg-avatar">👤</div>`;
    else content += `<div class="ai-msg-avatar ai-msg-avatar-bot"><img src="${MASCOT_IMG}" alt="DARO" class="msg-avatar-img" /></div>`;
    content += `<div class="ai-msg-content">`;
    if (image) content += `<div class="ai-msg-image"><img src="${image}" alt="${imageName || 'uploaded'}" onclick="window.open(this.src)" /></div>`;
    if (text) content += `<div class="ai-msg-text">${formatAIResponse(text)}</div>`;
    content += `<div class="ai-msg-time">${timeStr}</div></div>`;
    msgDiv.innerHTML = content;
    body.appendChild(msgDiv);
    body.scrollTop = body.scrollHeight;
  }

  function formatAIResponse(text) {
    if (!text) return '';
    let html = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>').replace(/\*(.*?)\*/g, '<em>$1</em>')
      .replace(/`(.*?)`/g, '<code>$1</code>').replace(/\n/g, '<br>');
    html = html.replace(/^- (.+)/gm, '<li>$1</li>');
    html = html.replace(/(<li>.*<\/li>)/gs, '<ul>$1</ul>');
    html = html.replace(/<\/ul>\s*<ul>/g, '');
    return html;
  }

  function showTyping() {
    const body = el('ai-chat-body');
    const id = 'typing-' + Date.now();
    const div = document.createElement('div');
    div.id = id; div.className = 'ai-msg ai-msg-assistant';
    div.innerHTML = `<div class="ai-msg-avatar ai-msg-avatar-bot"><img src="${MASCOT_IMG}" alt="DARO" class="msg-avatar-img" /></div>
      <div class="ai-msg-content"><div class="ai-typing"><span class="ai-typing-dot"></span><span class="ai-typing-dot"></span><span class="ai-typing-dot"></span></div></div>`;
    body.appendChild(div); body.scrollTop = body.scrollHeight; return id;
  }
  function removeTyping(id) { document.getElementById(id)?.remove(); }

  // ---- History ----
  function saveHistory() { try { localStorage.setItem('antam_ai_history', JSON.stringify(chatHistory.slice(-30))); } catch (e) { } }
  function loadHistory() {
    try {
      const saved = JSON.parse(localStorage.getItem('antam_ai_history') || '[]');
      if (saved.length > 0) {
        chatHistory = saved;
        const body = el('ai-chat-body');
        if (body) {
          saved.forEach(m => {
            body.querySelector('.ai-welcome')?.remove();
            const msgDiv = document.createElement('div');
            msgDiv.className = `ai-msg ai-msg-${m.role}`;
            const timeStr = m.time ? new Date(m.time).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '';
            let content = m.role === 'user' ? `<div class="ai-msg-avatar">👤</div>` : `<div class="ai-msg-avatar ai-msg-avatar-bot"><img src="${MASCOT_IMG}" class="msg-avatar-img" /></div>`;
            content += `<div class="ai-msg-content">`;
            if (m.text) content += `<div class="ai-msg-text">${formatAIResponse(m.text)}</div>`;
            content += `<div class="ai-msg-time">${timeStr}</div></div>`;
            msgDiv.innerHTML = content; body.appendChild(msgDiv);
          });
          body.scrollTop = body.scrollHeight;
        }
      }
    } catch (e) { }
  }

  function clearChat() {
    chatHistory = []; localStorage.removeItem('antam_ai_history'); stopSpeaking();
    const body = el('ai-chat-body');
    if (body) {
      body.innerHTML = getWelcomeHTML();
      setTimeout(() => setupMascot3D('ai-mascot-welcome', { enableMouseTrack: true, enableClick: true, enableFloat: true }), 100);
    }
    if (typeof showToast === 'function') showToast('Chat berhasil dibersihkan.', 'success');
  }

  return { init, togglePanel, toggleVoice, toggleTTS, sendMessage, sendSuggestion, handleImageUpload, removeImage, clearChat };
})();

// DARO AI Assistant dinonaktifkan
// document.addEventListener('DOMContentLoaded', () => { AI_ASSISTANT.init(); });
