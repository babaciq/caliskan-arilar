let VAPID_PUBLIC_KEY = '';

    function urlB64ToUint8Array(base64String) {
      const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
      const base64 = (base64String + padding).replace(/\-/g, '+').replace(/_/g, '/');
      const rawData = window.atob(base64);
      const outputArray = new Uint8Array(rawData.length);
      for (let i = 0; i < rawData.length; ++i) {
        outputArray[i] = rawData.charCodeAt(i);
      }
      return outputArray;
    }

    let allTasks = [];
    let allEvents = [];
    let allFinance = { bills: [], expenses: [] };
    let allVehicles = {};
    let allWarranties = [];
    let allLove = { status: 'idle' };
    let allMovies = [];
    let allHealth = { weights: [], targets: { member1: 70.0, member2: 60.0 } };
    let allMood = { entries: [] };
    let allDecisions = { decisions: [] };
    let allRooms = { rooms: [] };
    let allHive = { energy: 35, level: 1, level_name: 'Yeni Yuva 🏠', streak: 1, coupons: [], recent_kudos: [], adventure: null };
    let allShopping = { items: [] };
    let shoppingFilter = 'all';
    let currentQuickExpCat = 'market';
    let currentQuickExpPayer = 'member1';
    let currentTasksSubTab = 'list';
    let currentRoomsView = 'map';
    let activeSelectedRoomId = 'salon';
    let weightChartInstance = null;
    let movieFilter = 'watchlist';
    let movieSearchTimeout = null;
    let currentCategory = 'all';
    let currentTab = 'home';
    let isDoneTasksExpanded = false;
    let financeSubTab = 'expenses';
    let garageSubTab = 'vehicle';
    let currentPin = localStorage.getItem('arilar_pin') || '';
    let currentUser = JSON.parse(localStorage.getItem('arilar_user') || 'null');
    let currentDetailTaskId = null;
    let currentWarrantyPhotoBase64 = null;
    let speechRecognitionInstance = null;
    let isSpeechListening = false;

    let calYear = new Date().getFullYear();
    let calMonth = new Date().getMonth(); // 0-11
    let selectedDateStr = new Date().toISOString().split('T')[0];

    const monthNamesTr = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

    const eventTypes = {
      anniversary: { name: 'Yıldönümü', icon: '💍', badge: 'bg-rose-500/20 text-rose-300 border-rose-500/30', dot: '#f43f5e' },
      birthday: { name: 'Doğum Günü', icon: '🎂', badge: 'bg-purple-500/20 text-purple-300 border-purple-500/30', dot: '#c084fc' },
      plan: { name: 'Plan', icon: '📅', badge: 'bg-amber-500/20 text-amber-300 border-amber-500/30', dot: '#f59e0b' },
      academic: { name: 'Okul / Eğitim', icon: '🎓', badge: 'bg-blue-500/20 text-blue-300 border-blue-500/30', dot: '#60a5fa' },
      bill: { name: 'Ödeme', icon: '💳', badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30', dot: '#34d399' }
    };

    const categoryMeta = {
      market: { name: 'Market', icon: '🛒', color: 'text-amber-400 bg-amber-400/10 border-amber-400/20' },
      medikal: { name: 'Medikal', icon: '💊', color: 'text-cyan-400 bg-cyan-400/10 border-cyan-400/20' },
      tamirat: { name: 'Montaj', icon: '🛠️', color: 'text-blue-400 bg-blue-400/10 border-blue-400/20' },
      temizlik: { name: 'Temizlik', icon: '🧹', color: 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20' },
      araba: { name: 'Araba', icon: '🚗', color: 'text-rose-400 bg-rose-400/10 border-rose-400/20' },
      ozel: { name: 'Özel', icon: '💍', color: 'text-purple-400 bg-purple-400/10 border-purple-400/20' }
    };

    function showToast(msg) {
      const t = document.getElementById('toast');
      document.getElementById('toastMsg').innerText = msg;
      t.classList.remove('opacity-0', 'translate-y-2');
      setTimeout(() => t.classList.add('opacity-0', 'translate-y-2'), 2200);
    }

    // --- GÜVENLİK & KİLİTLEME YÖNETİMİ ---
    let lockoutTimerInterval = null;

    function checkLockout() {
      const lockedUntil = parseInt(localStorage.getItem('arilar_locked_until') || '0', 10);
      const now = Date.now();
      if (lockedUntil > now) {
        const remaining = Math.ceil((lockedUntil - now) / 1000);
        applyLockoutUI(remaining);
        return true;
      }
      clearLockoutUI();
      return false;
    }

    function applyLockoutUI(seconds) {
      const pinInput = document.getElementById('pinInput');
      const pinSubmitBtn = document.getElementById('pinSubmitBtn');
      const pinLockoutBox = document.getElementById('pinLockoutBox');
      const pinLockoutTimer = document.getElementById('pinLockoutTimer');
      const pinError = document.getElementById('pinError');
      
      if (pinError) pinError.classList.add('hidden');
      if (pinLockoutBox) pinLockoutBox.classList.remove('hidden');
      if (pinInput) {
        pinInput.disabled = true;
        pinInput.value = '';
        pinInput.placeholder = '🔒';
      }
      if (pinSubmitBtn) {
        pinSubmitBtn.disabled = true;
        pinSubmitBtn.classList.add('opacity-50', 'pointer-events-none');
      }

      let remaining = seconds;
      if (pinLockoutTimer) {
        pinLockoutTimer.innerText = `Güvenlik Kilidi: ${remaining} sn bekleyin`;
      }

      if (lockoutTimerInterval) clearInterval(lockoutTimerInterval);
      lockoutTimerInterval = setInterval(() => {
        remaining--;
        if (remaining <= 0) {
          clearInterval(lockoutTimerInterval);
          lockoutTimerInterval = null;
          localStorage.removeItem('arilar_locked_until');
          clearLockoutUI();
        } else {
          if (pinLockoutTimer) {
            pinLockoutTimer.innerText = `Güvenlik Kilidi: ${remaining} sn bekleyin`;
          }
        }
      }, 1000);
    }

    function clearLockoutUI() {
      const pinInput = document.getElementById('pinInput');
      const pinSubmitBtn = document.getElementById('pinSubmitBtn');
      const pinLockoutBox = document.getElementById('pinLockoutBox');
      if (pinLockoutBox) pinLockoutBox.classList.add('hidden');
      if (pinInput) {
        pinInput.disabled = false;
        pinInput.placeholder = '••••';
        pinInput.focus();
      }
      if (pinSubmitBtn) {
        pinSubmitBtn.disabled = false;
        pinSubmitBtn.classList.remove('opacity-50', 'pointer-events-none');
      }
    }

    function updateUserBadge() {
      const badge = document.getElementById('userBadge');
      if (!badge) return;
      if (currentUser) {
        badge.className = `text-[10px] font-bold px-2 py-0.5 rounded-full border ${currentUser.badge || 'text-amber-400 bg-amber-500/10 border-amber-500/30'} flex items-center gap-1 cursor-pointer hover:opacity-80 transition`;
        badge.innerHTML = `<span>${currentUser.avatar}</span> <span>${escapeHtml(currentUser.name)}</span>`;
        badge.title = 'Kullanıcıyı Değiştir / Çıkış Yap';
        badge.classList.remove('hidden');
      } else {
        badge.classList.add('hidden');
      }

      // Sistem ve felaket kurtarma yedeği sadece Deniz kullanıcısında gözükür
      const disasterCard = document.getElementById('disasterRecoveryCard');
      if (disasterCard) {
        if (currentUser && currentUser.id === 'member1') {
          disasterCard.classList.remove('hidden');
        } else {
          disasterCard.classList.add('hidden');
        }
      }
    }

    function checkAuth() {
      checkLockout();
      updateUserBadge();
      if (!currentPin) {
        document.getElementById('pinModal').classList.remove('hidden');
        if (!checkLockout()) {
          setTimeout(() => document.getElementById('pinInput')?.focus(), 100);
        }
      } else {
        document.getElementById('pinModal').classList.add('hidden');
        initNotificationButton();
        loadOfflineCache();
        fetchData();
      }
    }

    async function submitPin() {
      if (checkLockout()) return;
      const pinInput = document.getElementById('pinInput');
      const pin = pinInput.value.trim();
      if (pin.length < 4) return;
      
      const pinError = document.getElementById('pinError');
      try {
        const res = await fetch('api.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Arilar-PIN': pin },
          body: JSON.stringify({ action: 'verify_pin' })
        });
        const d = await res.json();
        
        if (res.status === 429 || d.locked) {
          const waitSec = d.remaining_seconds || 30;
          localStorage.setItem('arilar_locked_until', (Date.now() + waitSec * 1000).toString());
          applyLockoutUI(waitSec);
          return;
        }

        if (d.success) {
          currentPin = pin;
          currentUser = d.user || null;
          localStorage.setItem('arilar_pin', pin);
          if (d.user) localStorage.setItem('arilar_user', JSON.stringify(d.user));
          localStorage.removeItem('arilar_locked_until');
          localStorage.removeItem('arilar_fail_count');
          updateUserBadge();
          document.getElementById('pinModal').classList.add('hidden');
          pinError.classList.add('hidden');
          initNotificationButton();
          loadOfflineCache();
          fetchData();
          showToast(d.message || 'Hoş geldiniz! 🐝');
        } else {
          let fails = (parseInt(localStorage.getItem('arilar_fail_count') || '0', 10)) + 1;
          localStorage.setItem('arilar_fail_count', fails.toString());
          pinError.innerText = d.message || `Hatalı PIN! (${fails}. deneme)`;
          pinError.classList.remove('hidden');
          pinInput.value = '';
          pinInput.focus();
        }
      } catch (err) {
        pinError.innerText = 'Bağlantı hatası veya geçersiz PIN!';
        pinError.classList.remove('hidden');
      }
    }

    function logout() {
      const uName = currentUser ? currentUser.name : '';
      const msg = uName 
        ? `${uName} oturumunu kapatmak veya diğer kullanıcıya geçmek istiyor musunuz?` 
        : 'PIN kilidini sıfırlamak istiyor musunuz?';
      if (confirm(msg)) {
        localStorage.removeItem('arilar_pin');
        localStorage.removeItem('arilar_user');
        currentPin = '';
        currentUser = null;
        location.reload();
      }
    }

    // --- BİLDİRİM YÖNETİMİ ---
    let lastKnownTaskIds = null;
    let lastKnownEventsCount = null;

    
    async function initNotificationButton() {
      const btn = document.getElementById('btnNotify');
      if (!btn) return;
      if (!('Notification' in window)) {
        btn.style.display = 'none';
        return;
      }
      if (Notification.permission === 'granted') {
        btn.innerHTML = '<i class="fa-solid fa-bell text-amber-400"></i>';
        btn.title = 'Kilit Ekranı Bildirimleri Açık (Test etmek için tıkla)';
      } else if (Notification.permission === 'denied') {
        btn.innerHTML = '<i class="fa-solid fa-bell-slash text-slate-500"></i>';
        btn.title = 'Bildirimler Tarayıcıda Engellendi';
      } else {
        btn.innerHTML = '<i class="fa-regular fa-bell text-slate-400 animate-bounce"></i>';
        btn.title = 'Kilit Ekranı Bildirimlerini Aç';
      }
    }

    async function toggleNotificationPermission() {
      if (!('Notification' in window)) {
        alert('Bu tarayıcı bildirimleri desteklemiyor.');
        return;
      }

      // iPhone Kontrolü: Safari içinde mi yoksa Ana Ekrana Eklendi mi?
      const isIos = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
      const isStandalone = window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;

      if (isIos && !isStandalone) {
        alert("📲 iPhone Kilit Ekranı Bildirimi İçin:\n\nApple kuralları gereği Safari sekmesi içindeyken kilit ekranına bildirim atılamaz.\n\nLütfen önce:\n1. Safari'nin altındaki Paylaş (kare içinden ok çıkan) simgesine dokunun.\n2. 'Ana Ekrana Ekle' seçeneğini seçin.\n3. Ana ekrandaki arı simgesinden uygulamayı açıp bu zile tekrar basın.");
        return;
      }

      if (Notification.permission === 'denied') {
        alert('Bildirim izni engellenmiş. Tarayıcı ayarlarından site izinlerini sıfırlayıp tekrar deneyebilirsiniz.');
        return;
      }

      const perm = await Notification.requestPermission();
      initNotificationButton();

      if (perm !== 'granted') {
        showToast('Bildirim izni verilmedi');
        return;
      }

      // Service Worker Push Aboneliği Oluştur
      showToast('Kilit ekranı servisine bağlanılıyor... ⏳');
      try {
        if (!('serviceWorker' in navigator)) {
          showToast('Service Worker desteklenmiyor');
          return;
        }

        if (!VAPID_PUBLIC_KEY) {
          showToast('Web Push (VAPID) anahtarı sunucuda yapılandırılmamış');
          return;
        }
        const reg = await navigator.serviceWorker.ready;
        let sub = await reg.pushManager.getSubscription();

        if (!sub) {
          sub = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlB64ToUint8Array(VAPID_PUBLIC_KEY)
          });
        }

        // Sunucuya kaydet
        await fetch('api.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Arilar-PIN': currentPin },
          body: JSON.stringify({
            action: 'save_subscription',
            subscription: sub.toJSON()
          })
        });

        // Kendi cihazımıza test bildirimi gönder
        await fetch('api.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Arilar-PIN': currentPin },
          body: JSON.stringify({ action: 'send_test_push' })
        });

        initNotificationButton();
        showToast('🔔 Kilit ekranı bildirimleri açıldı! Test bildirimi yollandı.');
      } catch (err) {
        console.error('Push error:', err);
        showToast('Push aboneliği kurulamadı: ' + err.message);
      }
    }

    function showAppNotification(title, body) {
      if (!('Notification' in window) || Notification.permission !== 'granted') return;
      
      if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
        navigator.serviceWorker.ready.then(reg => {
          reg.showNotification(title, {
            body,
            icon: 'icon.png',
            badge: 'icon.png',
            vibrate: [200, 100, 200],
            tag: 'arilar-' + Date.now()
          });
        }).catch(() => {
          try { new Notification(title, { body, icon: 'icon.png' }); } catch (e) {}
        });
      } else {
        try { new Notification(title, { body, icon: 'icon.png' }); } catch (e) {}
      }
    }

    function checkLiveNotifications(tasks, events) {
      if (lastKnownTaskIds === null) {
        lastKnownTaskIds = new Set(tasks.map(t => t.id));
        lastKnownEventsCount = events.length;
        checkTodayEventsAlert(events);
        return;
      }

      // Yeni eklenen görev var mı kontrol et
      const newlyAdded = tasks.filter(t => !lastKnownTaskIds.has(t.id));
      if (newlyAdded.length > 0) {
        const text = newlyAdded.map(t => t.text).slice(0, 2).join(', ');
        showAppNotification('🐝 Yeni Görev Eklendi!', text);
      }
      lastKnownTaskIds = new Set(tasks.map(t => t.id));

      // Yeni etkinlik var mı
      if (events.length > lastKnownEventsCount) {
        const lastEv = events[events.length - 1];
        showAppNotification('📅 Yeni Plan Eklendi!', lastEv.title || 'Yeni özel gün planlandı');
      }
      lastKnownEventsCount = events.length;
    }

    function checkTodayEventsAlert(events) {
      const todayStr = new Date().toISOString().split('T')[0];
      const todayEvents = events.filter(ev => {
        if (ev.date === todayStr) return true;
        if (ev.recurring === 'yearly' && todayStr.endsWith(ev.date.substring(5))) return true;
        return false;
      });

      const lastAlerted = localStorage.getItem('arilar_today_alert_date');
      if (todayEvents.length > 0 && lastAlerted !== todayStr) {
        todayEvents.forEach(ev => {
          showAppNotification('🎉 Bugün Özel Gün!', `${ev.title}${ev.time ? ' (Saat: ' + ev.time + ')' : ''}`);
        });
        localStorage.setItem('arilar_today_alert_date', todayStr);
      }
    }

    let lastDataETag = null;
    let isOfflineMode = false;
    let isMovieDragging = false;

    function applyDataPayload(data) {
      if (!data) return;
      if (data.user) {
        currentUser = data.user;
        localStorage.setItem('arilar_user', JSON.stringify(data.user));
        updateUserBadge();
      }
      if (data.config && typeof data.config.vapid_public_key === 'string') {
        VAPID_PUBLIC_KEY = data.config.vapid_public_key;
      }
      if (data.tasks) allTasks = data.tasks;
      if (data.events) allEvents = data.events;
      if (data.finance) allFinance = data.finance;
      if (data.vehicles) allVehicles = data.vehicles;
      if (data.warranties) allWarranties = data.warranties;
      if (data.love) allLove = data.love;
      if (data.movies) allMovies = data.movies;
      if (data.health) allHealth = data.health;
      if (data.mood) allMood = data.mood;
      if (data.decisions) allDecisions = data.decisions;
      if (data.rooms) allRooms = data.rooms;
      if (data.hive) allHive = data.hive;
      if (data.shopping) allShopping = data.shopping;

      // Çevrimdışı yerel yedek kaydı
      try {
        localStorage.setItem('arilar_offline_data', JSON.stringify({
          tasks: allTasks,
          events: allEvents,
          finance: allFinance,
          vehicles: allVehicles,
          warranties: allWarranties,
          love: allLove,
          movies: allMovies,
          health: allHealth,
          hive: allHive,
          shopping: allShopping,
          cached_at: new Date().toISOString()
        }));
      } catch (e) {}

      try { renderHomeHub(); } catch (e) { console.error('renderHomeHub error:', e); }
      try { renderHive(); } catch (e) { console.error('renderHive error:', e); }
      try { renderUrgentRooms(); } catch (e) { console.error('renderUrgentRooms error:', e); }
      try { updateDailyNarrative(); } catch (e) { console.error('updateDailyNarrative error:', e); }
      try { renderTodayStrip(); } catch (e) { console.error('renderTodayStrip error:', e); }
      try { renderLove(); } catch (e) { console.error('renderLove error:', e); }
      try { checkLoveBanner(); } catch (e) { console.error('checkLoveBanner error:', e); }

      if (currentTab === 'home') {
        renderHomeHub();
      } else if (currentTab === 'tasks') {
        if (currentTasksSubTab === 'rooms') renderRooms();
        else if (currentTasksSubTab === 'market') renderShopping();
        else renderTasks();
      }
      else if (currentTab === 'calendar') {
        renderCalendar();
        renderCountdowns();
        renderSelectedDateEvents();
      } else if (currentTab === 'activities') {
        renderLove();
        if (!isMovieDragging) renderMovies();
        renderHealth();
        renderMood();
        renderDecisions();
        renderAdventure();
      } else if (currentTab === 'finance') {
        renderFinance();
      } else if (currentTab === 'garage') {
        renderVehicle();
        renderWarranties();
        if (currentUser && currentUser.id === 'member1') {
          checkSystemHealth();
        }
      }

      checkLiveNotifications(allTasks, allEvents);
    }

    function loadOfflineCache() {
      try {
        const cached = localStorage.getItem('arilar_offline_data');
        if (cached) {
          const data = JSON.parse(cached);
          applyDataPayload(data);
          updateOfflineIndicator(!navigator.onLine);
        }
      } catch (e) {}
    }

    function updateOfflineIndicator(offline) {
      isOfflineMode = offline;
      const banner = document.getElementById('offlineModeBanner');
      if (banner) {
        banner.classList.toggle('hidden', !offline);
      }
      const syncText = document.getElementById('syncText');
      if (syncText) {
        syncText.innerText = offline ? 'Çevrimdışı' : 'Canlı';
      }
    }

    async function fetchData(isManual = false) {
      if (!currentPin) return;
      const dot = document.getElementById('syncDot');
      if (dot) dot.className = 'w-2 h-2 rounded-full bg-amber-400 animate-ping';

      const token = localStorage.getItem('arilar_token');
      const headers = { 'X-Arilar-PIN': currentPin };
      if (token) headers['Authorization'] = `Bearer ${token}`;
      if (lastDataETag && !isManual) {
        headers['If-None-Match'] = lastDataETag;
      }

      try {
        const res = await fetch('api.php', { headers });
        if (res.status === 401) {
          logout();
          return;
        }

        const newTok = res.headers.get('X-Arilar-Session');
        if (newTok) localStorage.setItem('arilar_token', newTok);

        // 304 Not Modified: Veride değişiklik yok, sıfır ağ yükü ve CPU tasarrufu
        if (res.status === 304) {
          if (dot) dot.className = 'w-2 h-2 rounded-full bg-emerald-400';
          updateOfflineIndicator(false);
          if (isManual) showToast('Veriler güncel ✓');
          return;
        }

        const etag = res.headers.get('ETag');
        if (etag) lastDataETag = etag;

        const data = await res.json();
        if (data && data.success) {
          if (data.token) localStorage.setItem('arilar_token', data.token);
          applyDataPayload(data);
          updateOfflineIndicator(false);
          if (dot) dot.className = 'w-2 h-2 rounded-full bg-emerald-400';
          if (isManual) showToast('Veriler eşitlendi 🔄');
        }
      } catch (err) {
        if (dot) dot.className = 'w-2 h-2 rounded-full bg-rose-400';
        updateOfflineIndicator(true);
        loadOfflineCache();
      }
    }

    let currentActivitiesSubTab = localStorage.getItem('arilar_act_subtab') || 'movies';

    function switchActivitiesSubTab(subTab) {
      triggerHaptic('light');
      currentActivitiesSubTab = subTab;
      localStorage.setItem('arilar_act_subtab', subTab);

      const subMovies = document.getElementById('actSubTab-movies');
      const subCouple = document.getElementById('actSubTab-couple');
      const subHealth = document.getElementById('actSubTab-health');

      const btnMovies = document.getElementById('actSubTabBtn-movies');
      const btnCouple = document.getElementById('actSubTabBtn-couple');
      const btnHealth = document.getElementById('actSubTabBtn-health');

      [subMovies, subCouple, subHealth].forEach(el => el && el.classList.add('hidden'));
      [btnMovies, btnCouple, btnHealth].forEach(b => {
        if (b) b.className = 'flex-1 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white transition flex items-center justify-center gap-1.5';
      });

      if (subTab === 'movies') {
        if (btnMovies) btnMovies.className = 'flex-1 py-2 rounded-xl text-xs font-bold bg-amber-500 text-slate-950 shadow transition flex items-center justify-center gap-1.5';
        if (subMovies) subMovies.classList.remove('hidden');
        renderMovies();
      } else if (subTab === 'couple') {
        if (btnCouple) btnCouple.className = 'flex-1 py-2 rounded-xl text-xs font-bold bg-amber-500 text-slate-950 shadow transition flex items-center justify-center gap-1.5';
        if (subCouple) subCouple.classList.remove('hidden');
        renderAdventure();
        renderMood();
        renderDecisions();
        if (typeof renderLove === 'function') renderLove();
      } else if (subTab === 'health') {
        if (btnHealth) btnHealth.className = 'flex-1 py-2 rounded-xl text-xs font-bold bg-amber-500 text-slate-950 shadow transition flex items-center justify-center gap-1.5';
        if (subHealth) subHealth.classList.remove('hidden');
        renderHealth();
        setTimeout(renderWeightChart, 80);
      }
    }

    // ==========================================
    // 🏠 KOVAN HUB (ANA SAYFA)
    // ==========================================
    function toggleDoneTasksAccordion() {
      triggerHaptic('light');
      isDoneTasksExpanded = !isDoneTasksExpanded;
      renderTasks();
    }

    function renderHomeHub() {
      // 1. Selamlama & Tarih
      const greetingEl = document.getElementById('homeGreetingTitle');
      const dateEl = document.getElementById('homeCurrentDate');
      const now = new Date();
      const trDays = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
      const trMonths = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
      
      if (dateEl) {
        dateEl.innerText = `${now.getDate()} ${trMonths[now.getMonth()]} ${trDays[now.getDay()]}`;
      }

      if (greetingEl) {
        const hour = now.getHours();
        let greetingWord = 'İyi Günler';
        if (hour >= 6 && hour < 12) greetingWord = 'Günaydın';
        else if (hour >= 18 && hour < 23) greetingWord = 'İyi Akşamlar';
        else if (hour >= 23 || hour < 6) greetingWord = 'Huzurlu Geceler';

        if (currentUser) {
          greetingEl.innerHTML = `${greetingWord}, ${escapeHtml(currentUser.name)}! <span class="animate-bounce inline-block">🐝</span>`;
        } else {
          greetingEl.innerHTML = `${greetingWord}, Deniz & Ece! <span class="animate-bounce inline-block">🐝</span>`;
        }
      }

      // 2. Kovan Seviyesi & Streak
      const streakEl = document.getElementById('homeStreakBadge');
      const levelEl = document.getElementById('homeHiveLevel');
      const energyValEl = document.getElementById('homeHiveEnergyVal');
      const barEl = document.getElementById('homeHiveProgressBar');
      if (streakEl) streakEl.innerHTML = `🔥 ${allHive.streak || 1} Gün Streak`;
      if (levelEl) levelEl.innerText = `Sv. ${allHive.level || 1} ${allHive.level_name || 'Yeni Yuva 🏠'}`;
      if (energyValEl) energyValEl.innerText = `${allHive.energy || 35} / 100`;
      if (barEl) barEl.style.width = `${Math.min(100, allHive.energy || 35)}%`;

      // 3. Günün Mikro-Anlatısı
      updateDailyNarrative();

      // 4. Kart 1: Görevler & Ev
      const pendingTasks = allTasks.filter(t => !t.done);
      const tasksBadge = document.getElementById('hubTasksCountBadge');
      const tasksSub = document.getElementById('hubTasksSubtitle');
      if (tasksBadge) tasksBadge.innerText = `${pendingTasks.length} Bekliyor`;
      if (tasksSub) {
        if (pendingTasks.length > 0) {
          tasksSub.innerText = `Sıradaki: ${pendingTasks[0].text}`;
        } else {
          tasksSub.innerText = 'Harika! Tüm ev işleri tamamlandı 🌿';
        }
      }

      // 5. Kart 2: Bütçe (Budget App Önizlemesi)
      const budgetStatusBadge = document.getElementById('hubBudgetStatusBadge');
      const budgetRemainingEl = document.getElementById('hubBudgetRemaining');
      const budgetDailyEl = document.getElementById('hubBudgetDaily');
      const target = allFinance.target_monthly_budget || 35000;
      const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      const expensesThisMonth = (allFinance.expenses || []).filter(e => (e.date || '').startsWith(currentMonth));
      const spent = expensesThisMonth.reduce((acc, e) => acc + (parseFloat(e.amount) || 0), 0);
      const remaining = Math.max(0, target - spent);

      // Kalan gün hesabı
      const totalDays = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
      const currentDay = now.getDate();
      const daysLeft = Math.max(1, totalDays - currentDay + 1);
      const dailyAllowance = Math.round(remaining / daysLeft);

      if (budgetRemainingEl) budgetRemainingEl.innerText = formatCurrency(remaining);
      if (budgetDailyEl) budgetDailyEl.innerHTML = `<i class="fa-solid fa-coins text-amber-400"></i> Günlük Limit: <strong>${formatCurrency(dailyAllowance)} / gün</strong>`;
      if (budgetStatusBadge) {
        const spentPct = target > 0 ? (spent / target) * 100 : 0;
        if (spentPct >= 90) {
          budgetStatusBadge.innerText = 'Kritik!';
          budgetStatusBadge.className = 'text-[10px] px-2 py-0.2 rounded-full bg-rose-500/20 text-rose-300 font-bold border border-rose-500/30';
        } else if (spentPct >= 70) {
          budgetStatusBadge.innerText = 'Dikkat';
          budgetStatusBadge.className = 'text-[10px] px-2 py-0.2 rounded-full bg-amber-500/20 text-amber-300 font-bold border border-amber-500/30';
        } else {
          budgetStatusBadge.innerText = 'Dengeli';
          budgetStatusBadge.className = 'text-[10px] px-2 py-0.2 rounded-full bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/30';
        }
      }

      // 6. Kart 3: Takvim & Sıradaki Etkinlik
      const nextEventEl = document.getElementById('hubNextEventText');
      if (nextEventEl) {
        const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        const upcoming = allEvents
          .map(ev => {
            let evDate = ev.date;
            if (ev.recurring === 'yearly' && evDate) {
              evDate = `${now.getFullYear()}-${evDate.slice(5)}`;
              if (evDate < todayStr) evDate = `${now.getFullYear() + 1}-${ev.date.slice(5)}`;
            }
            const diffDays = Math.ceil((new Date(evDate) - new Date(todayStr)) / 86400000);
            return { ...ev, computedDate: evDate, diffDays };
          })
          .filter(ev => ev.diffDays >= 0)
          .sort((a, b) => a.diffDays - b.diffDays);

        if (upcoming.length > 0) {
          const next = upcoming[0];
          const daysText = next.diffDays === 0 ? 'Bugün!' : `${next.diffDays} gün kaldı`;
          nextEventEl.innerText = `${next.title} — ${daysText}`;
        } else {
          nextEventEl.innerText = 'Kayıtlı yakın etkinlik yok';
        }
      }

      // 7. Kart 4: Aktivite (Film & Fit Çift)
      const actEl = document.getElementById('hubActivitiesText');
      if (actEl) {
        const unwatched = allMovies.filter(m => !m.watched);
        if (unwatched.length > 0) {
          actEl.innerText = `Sıradaki Film: ${unwatched[0].title || unwatched[0].name}`;
        } else {
          actEl.innerText = 'İzleme listesi hazır • Fit Çift takibi';
        }
      }

      // 8. Kart 5: Araç & Garanti
      const vehEl = document.getElementById('hubVehicleText');
      if (vehEl) {
        if (allVehicles && allVehicles.inspection_date) {
          const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
          const diff = Math.round((new Date(allVehicles.inspection_date) - new Date(todayStr)) / 86400000);
          vehEl.innerText = diff > 0 ? `Muayene: ${diff} gün kaldı` : 'Muayene tarihi yaklaştı';
        } else {
          vehEl.innerText = 'Muayene & Sigorta takibi';
        }
      }

      // 9. Bal Renginde 4 Ana Kategori (Bugün Kovanda, Yaklaşanlar, Biz, Finansal Durum)
      renderHoneyCategories();
    }

    function formatCurrency(num) {
      const n = Math.round(parseFloat(num) || 0);
      return n.toLocaleString('tr-TR') + ' ₺';
    }

    function renderHoneyCategories() {
      const now = new Date();
      const localYear = now.getFullYear();
      const localMonth = String(now.getMonth() + 1).padStart(2, '0');
      const localDay = String(now.getDate()).padStart(2, '0');
      const todayStr = `${localYear}-${localMonth}-${localDay}`;

      // ── 1. Bugün Kovanda (Görevler) ──────────────────────────────
      const countEl = document.getElementById('honeyTodayTaskCount');
      const listEl = document.getElementById('honeyTodayTasksList');
      if (countEl && listEl) {
        const allCompleted = (allTasks || []).filter(t => t.done);
        const totalCompleted = allCompleted.length;
        const totalTasks = (allTasks || []).length;
        countEl.innerText = `${totalCompleted}/${totalTasks} görev tamamlandı`;

        const completedToday = (allTasks || []).filter(t => t.done && t.completed_at && t.completed_at.startsWith(todayStr));
        const completedToShow = completedToday.length > 0 ? completedToday : allCompleted.slice(0, 3);
        const pendingTasks = (allTasks || []).filter(t => !t.done);

        let html = '';
        const displayTasks = [...pendingTasks.slice(0, 6), ...completedToShow.slice(0, 3)];

        if (displayTasks.length === 0) {
          html = `<div class="text-[11px] text-slate-500 py-1 italic">Bugün için henüz bir görev bulunmuyor.</div>`;
        } else {
          displayTasks.forEach(t => {
            const isDone = !!t.done;
            // Saf 22x24 px inline SVG altıgen (hexagon)
            // Tamamlanmış: İçi tamamen sarı dolgulu (fill="#f59e0b" stroke="#f59e0b"), tik yok
            // Tamamlanmamış: İçi boş (fill="none" stroke="#d49a37" stroke-width="2")
            const honeycombSvg = isDone
              ? `<svg width="22" height="24" viewBox="0 0 22 24" class="shrink-0"><polygon points="11,2 20.5,7.5 20.5,16.5 11,22 1.5,16.5 1.5,7.5" fill="#f59e0b" stroke="#f59e0b" stroke-width="2" stroke-linejoin="round" /></svg>`
              : `<svg width="22" height="24" viewBox="0 0 22 24" class="shrink-0"><polygon points="11,2 20.5,7.5 20.5,16.5 11,22 1.5,16.5 1.5,7.5" fill="none" stroke="#d49a37" stroke-width="2" stroke-linejoin="round" /></svg>`;

            html += `
              <div onclick="openHoneyTaskActionModal('${t.id}')" class="flex items-center gap-3 py-1.5 px-1 rounded-lg hover:bg-slate-900/40 cursor-pointer active:scale-[0.99] transition select-none">
                <div onclick="event.stopPropagation(); toggleTask('${t.id}')" class="shrink-0 flex items-center justify-center cursor-pointer hover:scale-110 active:scale-95 transition" title="${isDone ? 'Görevi yapılmadı olarak işaretle' : 'Görevi tamamla'}">
                  ${honeycombSvg}
                </div>
                <span class="min-w-0 flex-1 text-[11px] text-slate-200 font-medium leading-tight truncate">
                  ${escapeHtml(t.text)}
                </span>
              </div>
            `;
          });
        }
        listEl.innerHTML = html;
      }

      // ── 2. Yaklaşanlar ──────────────────────────────────────────
      const billsEl = document.getElementById('honeyUpcomingBills');
      const eventsEl = document.getElementById('honeyUpcomingEvents');
      const maintsEl = document.getElementById('honeyUpcomingMaintenances');

      function formatRemainingDaysText(diffDays) {
        if (diffDays === 0) return 'Bugün';
        if (diffDays === 1) return 'Yarın';
        if (diffDays > 1) return `${diffDays} gün kaldı`;
        if (diffDays === -1) return 'Dün (Gecikti)';
        if (diffDays < -1) return `${Math.abs(diffDays)} gün gecikti`;
        return '';
      }

      // 1. Yaklaşan Ödemeler
      if (billsEl) {
        try {
          const paymentsList = [];
          const currentMonth = `${now.getFullYear()}-${localMonth}`;

          // allFinance.bills
          (allFinance.bills || []).forEach(b => {
            const isPaidThisMonth = b.paid_months && (!Array.isArray(b.paid_months) && b.paid_months[currentMonth]);
            let dueYear = now.getFullYear();
            let dueMonth = now.getMonth();
            if (isPaidThisMonth) {
              dueMonth += 1;
            }
            const dueDay = parseInt(b.due_day) || 1;
            const dueDate = new Date(dueYear, dueMonth, dueDay);
            const diffDays = Math.ceil((dueDate - new Date(todayStr + 'T00:00:00')) / 86400000);
            if (!isPaidThisMonth) {
              paymentsList.push({
                title: b.title,
                amount: b.amount ? formatMoney(b.amount) : '',
                diffDays: diffDays,
                isPaid: false
              });
            }
          });

          // allEvents içinde fatura / ödeme / ceza tipi etkinlikler
          (allEvents || []).forEach(ev => {
            const tLower = (ev.title || '').toLowerCase();
            if (ev.type === 'bill' || tLower.includes('ödeme') || tLower.includes('ceza') || tLower.includes('fatura') || tLower.includes('borç')) {
              let evDate = ev.date;
              if (ev.recurring === 'yearly' && evDate) {
                evDate = `${now.getFullYear()}-${evDate.slice(5)}`;
                if (evDate < todayStr) evDate = `${now.getFullYear() + 1}-${ev.date.slice(5)}`;
              }
              if (evDate) {
                const diffDays = Math.ceil((new Date(evDate + 'T00:00:00') - new Date(todayStr + 'T00:00:00')) / 86400000);
                const cleanTitle = ev.title.replace(/^[^\w\sğüşıöçĞÜŞİÖÇ]+/, '').trim();
                if (!paymentsList.some(p => p.title.toLowerCase().includes(cleanTitle.toLowerCase()))) {
                  paymentsList.push({
                    title: cleanTitle,
                    amount: '',
                    diffDays: diffDays,
                    isPaid: false
                  });
                }
              }
            }
          });

          // En yakından uzağa sırala (0 Bugün, 1 Yarın, 2+ gün kaldı önce, gecikenler sonra)
          paymentsList.sort((a, b) => {
            if (a.diffDays >= 0 && b.diffDays >= 0) return a.diffDays - b.diffDays;
            if (a.diffDays >= 0) return -1;
            if (b.diffDays >= 0) return 1;
            return b.diffDays - a.diffDays;
          });

          if (paymentsList.length === 0) {
            billsEl.innerHTML = `<div class="text-[10px] text-slate-500 italic">Yaklaşan ödeme kaydı bulunmuyor ✨</div>`;
          } else {
            billsEl.innerHTML = paymentsList.slice(0, 3).map(p => {
              const remText = formatRemainingDaysText(p.diffDays);
              const isUrgent = p.diffDays === 0 || p.diffDays === 1;
              const isOverdue = p.diffDays < 0;
              const colorClass = isOverdue ? 'font-bold text-rose-400' : (isUrgent ? 'font-black text-amber-300' : 'font-semibold text-slate-300');
              const amtStr = p.amount ? `<span class="text-slate-400 font-mono text-[10px] ml-1">(${p.amount})</span>` : '';
              return `
                <div class="py-0.5 truncate text-slate-200">
                  • ${escapeHtml(p.title)} — <span class="${colorClass}">${remText}</span>${amtStr}
                </div>
              `;
            }).join('');
          }
        } catch (e) {
          console.error('honeyUpcomingBills render error:', e);
          billsEl.innerHTML = `<div class="text-[10px] text-slate-500 italic">Yaklaşan ödeme kaydı bulunmuyor ✨</div>`;
        }
      }

      // 2. Yaklaşan Etkinlikler
      if (eventsEl) {
        try {
          const upcomingEvents = (allEvents || [])
            .filter(ev => {
              const tLower = (ev.title || '').toLowerCase();
              return ev.type !== 'bill' && !tLower.includes('ceza') && !tLower.includes('fatura') && !tLower.includes('ödeme') && !tLower.includes('borç');
            })
            .map(ev => {
              let evDate = ev.date;
              if (ev.recurring === 'yearly' && evDate) {
                evDate = `${now.getFullYear()}-${evDate.slice(5)}`;
                if (evDate < todayStr) evDate = `${now.getFullYear() + 1}-${ev.date.slice(5)}`;
              }
              const diffDays = Math.ceil((new Date(evDate + 'T00:00:00') - new Date(todayStr + 'T00:00:00')) / 86400000);
              return {
                ...ev,
                computedDate: evDate,
                diffDays
              };
            })
            .filter(ev => ev.diffDays >= 0)
            .sort((a, b) => a.diffDays - b.diffDays);

          if (upcomingEvents.length === 0) {
            eventsEl.innerHTML = `<div class="text-[10px] text-slate-500 italic">Kayıtlı yaklaşan etkinlik yok.</div>`;
          } else {
            eventsEl.innerHTML = upcomingEvents.slice(0, 3).map(ev => {
              const remText = formatRemainingDaysText(ev.diffDays);
              const isUrgent = ev.diffDays === 0 || ev.diffDays === 1;
              return `
                <div class="py-0.5 truncate text-slate-200">
                  • ${escapeHtml(ev.title)} — <span class="${isUrgent ? 'font-black text-rose-300' : 'font-semibold text-slate-300'}">${remText}</span>
                </div>
              `;
            }).join('');
          }
        } catch (e) {
          console.error('honeyUpcomingEvents render error:', e);
          eventsEl.innerHTML = `<div class="text-[10px] text-slate-500 italic">Kayıtlı yaklaşan etkinlik yok.</div>`;
        }
      }

      // 3. Yaklaşan Cihaz Bakımları
      if (maintsEl) {
        try {
          const maintItems = [];

          // Araç muayenesi
          if (allVehicles && allVehicles.inspection_date) {
            const diff = Math.ceil((new Date(allVehicles.inspection_date + 'T00:00:00') - new Date(todayStr + 'T00:00:00')) / 86400000);
            if (diff >= 0) {
              maintItems.push({
                title: `${allVehicles.plate || '34ABC123'} Muayenesi`,
                diffDays: diff
              });
            }
          }
          // Araç sigortası
          if (allVehicles && allVehicles.insurance_date) {
            const diff = Math.ceil((new Date(allVehicles.insurance_date + 'T00:00:00') - new Date(todayStr + 'T00:00:00')) / 86400000);
            if (diff >= 0 && diff <= 120) {
              maintItems.push({
                title: `${allVehicles.plate || '34ABC123'} Sigortası`,
                diffDays: diff
              });
            }
          }
          // Araç kaskosu
          if (allVehicles && allVehicles.kasko_date && allVehicles.kasko_date !== allVehicles.insurance_date) {
            const diff = Math.ceil((new Date(allVehicles.kasko_date + 'T00:00:00') - new Date(todayStr + 'T00:00:00')) / 86400000);
            if (diff >= 0 && diff <= 120) {
              maintItems.push({
                title: `${allVehicles.plate || '34ABC123'} Kaskosu`,
                diffDays: diff
              });
            }
          }

          // Cihaz ve Ev Bakımları (Warranties & Tasks)
          (allWarranties || []).forEach(w => {
            if (w.purchase_date && w.warranty_months) {
              const pDate = new Date(w.purchase_date + 'T00:00:00');
              const expDate = new Date(pDate.getFullYear(), pDate.getMonth() + parseInt(w.warranty_months), pDate.getDate());
              const diff = Math.ceil((expDate - new Date(todayStr + 'T00:00:00')) / 86400000);
              if (diff >= 0 && diff <= 90) {
                maintItems.push({
                  title: `${w.title} Garanti Bitişi`,
                  diffDays: diff
                });
              }
            }
          });

          // Tamirat & Bakım görevleri
          (allTasks || []).forEach(t => {
            if (!t.done && (t.category === 'tamirat' || (t.text || '').toLowerCase().includes('bakım') || (t.text || '').toLowerCase().includes('montaj') || (t.text || '').toLowerCase().includes('tamir'))) {
              const tLow = (t.text || '').toLowerCase();
              if (!tLow.includes('ceza') && !tLow.includes('borç') && !tLow.includes('fatura')) {
                if (t.due_date) {
                  const diff = Math.ceil((new Date(t.due_date + 'T00:00:00') - new Date(todayStr + 'T00:00:00')) / 86400000);
                  maintItems.push({
                    title: t.text,
                    diffDays: diff
                  });
                } else {
                  maintItems.push({
                    title: t.text,
                    diffDays: 999,
                    customLabel: 'Planlanacak'
                  });
                }
              }
            }
          });

          // En yakından uzağa sırala
          maintItems.sort((a, b) => a.diffDays - b.diffDays);

          if (maintItems.length === 0) {
            maintsEl.innerHTML = `<div class="text-[10px] text-slate-500 italic">Yakın tarihte planlanan cihaz bakımı yok ✨</div>`;
          } else {
            maintsEl.innerHTML = maintItems.slice(0, 3).map(m => {
              const remText = m.customLabel ? m.customLabel : formatRemainingDaysText(m.diffDays);
              const isUrgent = m.diffDays === 0 || m.diffDays === 1;
              return `
                <div class="py-0.5 truncate text-slate-200">
                  • ${escapeHtml(m.title)} — <span class="${isUrgent ? 'font-black text-blue-300' : 'font-semibold text-slate-300'}">${remText}</span>
                </div>
              `;
            }).join('');
          }
        } catch (e) {
          console.error('honeyUpcomingMaintenances render error:', e);
          maintsEl.innerHTML = `<div class="text-[10px] text-slate-500 italic">Yakın tarihte planlanan cihaz bakımı yok ✨</div>`;
        }
      }

      // ── 3. Biz ──────────────────────────────────────────────────
      const moodStatusEl = document.getElementById('honeyTodayMoodStatus');
      const actListEl = document.getElementById('honeyTodayActivitiesList');

      if (moodStatusEl && allMood && allMood.entries) {
        const member2Mood = allMood.entries.find(e => (e.user_id === 'member2' || (e.user_name || '').toLowerCase() === 'member2') && e.date === todayStr);
        const member1Mood = allMood.entries.find(e => (e.user_id === 'member1' || (e.user_name || '').toLowerCase() === 'member1') && e.date === todayStr);
        const parts = [];
        if (member2Mood) parts.push(`👩🏻‍💼 Ece: ${member2Mood.emoji}`);
        if (member1Mood) parts.push(`👨🏻‍💻 Deniz: ${member1Mood.emoji}`);
        if (parts.length > 0) {
          moodStatusEl.innerHTML = `<span class="text-amber-300 font-medium">${parts.join(' • ')}</span>`;
        } else {
          moodStatusEl.innerText = 'Bugün henüz ruh hali seçilmedi.';
        }
      }

      if (actListEl) {
        const activities = [];
        (allTasks || []).forEach(t => {
          if (t.done && t.completed_at && t.completed_at.startsWith(todayStr)) {
            const name = (t.completed_by && t.completed_by.name) ? t.completed_by.name : 'Ortak';
            activities.push(`✓ ${name}: "${t.text}" görevini tamamladı`);
          }
        });
        ((allRooms && allRooms.rooms) || []).forEach(r => {
          if (r.last_cleaned_at && r.last_cleaned_at.startsWith(todayStr)) {
            activities.push(`🧼 ${r.name} odası temizlendi`);
          }
        });
        if (allHive && allHive.adventure && allHive.adventure.completed) {
          activities.push(`🎲 Günün macerası tamamlandı`);
        }
        ((allHive && allHive.recent_kudos) || []).forEach(k => {
          if (k.action && !activities.some(a => a.includes(k.action))) {
            activities.push(`✨ ${k.userName || 'Biri'}: ${k.action}`);
          }
        });

        if (activities.length === 0) {
          actListEl.innerHTML = `<div class="text-[10px] text-slate-500 italic">Bugün henüz ortak aktivite kaydedilmedi ✨</div>`;
        } else {
          actListEl.innerHTML = activities.slice(0, 4).map(a => `
            <div class="truncate">• ${escapeHtml(a)}</div>
          `).join('');
        }
      }

      // ── 4. Finansal Durum ───────────────────────────────────────
      const incEl = document.getElementById('honeyFinanceIncome');
      const expEl = document.getElementById('honeyFinanceExpense');
      const remEl = document.getElementById('honeyFinanceRemaining');

      if (incEl && expEl && remEl) {
        const income = parseFloat(allFinance.monthly_income) || parseFloat(allFinance.budget_target) || 61750;
        const currentMonthKey = `${now.getFullYear()}-${localMonth}`;
        const expensesThisMonth = (allFinance.expenses || []).filter(e => (e.date || '').startsWith(currentMonthKey));
        const totalSpent = expensesThisMonth.reduce((acc, e) => acc + (parseFloat(e.amount) || 0), 0);
        const remaining = income - totalSpent;

        incEl.innerText = formatMoney(income);
        expEl.innerText = formatMoney(totalSpent);
        remEl.innerText = formatMoney(remaining);
      }
    }

    function switchTab(tab) {
      triggerHaptic('light');
      currentTab = tab;
      const tabIds = ['home', 'tasks', 'calendar', 'activities', 'finance', 'garage'];
      tabIds.forEach(t => {
        const el = document.getElementById('tab-' + t);
        const btn = document.getElementById('nav-btn-' + t);
        if (el) {
          if (t === tab) el.classList.remove('hidden');
          else el.classList.add('hidden');
        }
        if (btn) {
          if (t === tab) btn.className = 'flex flex-col items-center gap-1 text-amber-400 transition';
          else btn.className = 'flex flex-col items-center gap-1 text-slate-500 transition';
        }
      });

      const sub = document.getElementById('headerSubtitle');
      if (tab === 'home') {
        sub.innerText = 'Kovan & Günlük Özet';
        renderHomeHub();
      } else if (tab === 'tasks') {
        const pending = allTasks.filter(t => !t.done).length;
        sub.innerText = `${pending} bekleyen iş • 9 Oda`;
        if (currentTasksSubTab === 'rooms') renderRooms();
        else renderTasks();
        renderTodayStrip();
      } else if (tab === 'calendar') {
        sub.innerText = `${allEvents.length} kayıtlı özel gün`;
        renderCalendar();
        renderCountdowns();
        renderSelectedDateEvents();
      } else if (tab === 'activities') {
        sub.innerText = `Aşk, Film & Fit Çift`;
        switchActivitiesSubTab(currentActivitiesSubTab);
      } else if (tab === 'finance') {
        sub.innerText = `Budget & Bütçe Yönetimi`;
        renderFinance();
      } else if (tab === 'garage') {
        sub.innerText = `34ABC123 & ${allWarranties.length} Garanti`;
        renderVehicle();
        renderWarranties();
        if (currentUser && currentUser.id === 'member1') {
          checkSystemHealth();
        }
      }
    }

    // --- GÖREV FONKSİYONLARI ---
    function setCategory(cat) {
      currentCategory = cat;
      document.querySelectorAll('.pill').forEach(b => b.classList.remove('active'));
      const activeBtn = document.getElementById('pill-' + cat);
      if (activeBtn) activeBtn.classList.add('active');
      renderTasks();
    }

    function renderTasks() {
      const container = document.getElementById('taskListContainer');
      const filtered = allTasks.filter(t => currentCategory === 'all' || t.category === currentCategory);
      const pending = filtered.filter(t => !t.done);
      const done = filtered.filter(t => t.done);
      
      if (currentTab === 'tasks') {
        const totalPending = allTasks.filter(t => !t.done).length;
        document.getElementById('headerSubtitle').innerText = `${totalPending} bekleyen iş`;
        renderTodayStrip();
      }

      if (filtered.length === 0) {
        container.innerHTML = `
          <div class="text-center py-16 text-slate-500 text-xs">
            <div class="text-4xl mb-2">🎉</div>
            Harika! Bu kategoride açıkta hiçbir iş kalmadı.
          </div>
        `;
        return;
      }

      let html = '';
      pending.forEach(t => { html += renderTaskCard(t); });
      if (done.length > 0) {
        const isExp = isDoneTasksExpanded;
        html += `
          <div class="pt-3 pb-1">
            <button type="button" onclick="toggleDoneTasksAccordion()" class="w-full py-2.5 px-3.5 rounded-2xl glass border border-slate-800 text-xs font-semibold text-slate-400 hover:text-white flex items-center justify-between transition active:scale-[0.99] shadow-sm">
              <span class="flex items-center gap-2">
                <span class="w-5 h-5 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center text-[11px] font-bold">✓</span>
                <span>Tamamlanan Görevler (${done.length})</span>
              </span>
              <span class="flex items-center gap-1 text-[11px] text-slate-500 font-normal">
                <span>${isExp ? 'Gizle' : 'Göster'}</span>
                <i class="fa-solid ${isExp ? 'fa-chevron-up text-amber-400' : 'fa-chevron-down text-slate-500'} text-[10px] transition"></i>
              </span>
            </button>
            <div id="doneTasksCollapsible" class="${isExp ? 'space-y-2 mt-2.5' : 'hidden'}">
        `;
        done.forEach(t => { html += renderTaskCard(t); });
        html += `</div></div>`;
      }
      container.innerHTML = html;
    }

    function renderTaskCard(t) {
      const cat = categoryMeta[t.category] || { name: 'Genel', icon: '📌', color: 'text-slate-400 bg-slate-800 border-slate-700' };
      const createdBy = t.created_by ? `${t.created_by.avatar} ${escapeHtml(t.created_by.name)}` : null;
      const completedBy = (t.done && t.completed_by) ? `${t.completed_by.avatar} ${escapeHtml(t.completed_by.name)}` : null;
      const viewCount = (t.viewed_by && t.viewed_by.length > 0) ? t.viewed_by.length : 0;
      
      return `
        <div class="task-card glass rounded-2xl p-3.5 flex items-start gap-3 border border-slate-800/80 ${t.done ? 'done-task' : ''}">
          <input type="checkbox" ${t.done ? 'checked' : ''} onchange="toggleTask('${t.id}')" class="custom-check mt-0.5 shrink-0" title="${t.done ? 'Yapılacak yap' : 'Tamamla'}">
          <div class="flex-1 min-w-0 cursor-pointer" onclick="openTaskDetailModal('${t.id}')">
            <div class="flex items-center justify-between gap-1.5 mb-1 flex-wrap">
              <span class="text-[10px] font-semibold px-2 py-0.5 rounded-md border ${cat.color}">
                ${cat.icon} ${cat.name}
              </span>
              <div class="flex items-center gap-2 text-[10px]">
                ${createdBy ? `<span class="text-slate-400 font-medium flex items-center gap-1" title="Ekleyen"><i class="fa-solid fa-user-pen text-[9px] text-amber-500/80"></i> ${createdBy}</span>` : ''}
                ${viewCount > 0 ? `<span class="text-slate-400 hover:text-amber-400 flex items-center gap-1 bg-slate-800/50 px-1.5 py-0.5 rounded" title="Detayı Görenler: ${t.viewed_by.join(', ')}"><i class="fa-solid fa-eye text-[9px] text-blue-400"></i> ${viewCount}</span>` : ''}
              </div>
            </div>
            <p class="task-text text-sm font-medium text-slate-100 leading-snug break-words">
              ${escapeHtml(t.text)}
            </p>
            ${completedBy ? `<div class="mt-1.5 text-[10px] text-emerald-400/90 font-medium flex items-center gap-1"><i class="fa-solid fa-check-double text-[9px]"></i> ${completedBy} tamamladı</div>` : ''}
          </div>
          <div class="flex items-center gap-1">
            <button onclick="openTaskDetailModal('${t.id}')" class="text-slate-500 hover:text-amber-400 active:scale-90 p-1.5 rounded-lg transition" title="Detaylar & Kim Gördü">
              <i class="fa-solid fa-circle-info text-xs"></i>
            </button>
            <button onclick="deleteTask('${t.id}')" class="text-slate-500 hover:text-rose-400 active:scale-90 p-1.5 rounded-lg transition" title="Sil">
              <i class="fa-regular fa-trash-can text-xs"></i>
            </button>
          </div>
        </div>
      `;
    }

    // --- GÖREV DETAY & KİM GÖRDÜ MODAL FONKSİYONLARI ---
    async function openTaskDetailModal(taskId) {
      const task = allTasks.find(t => t.id === taskId);
      if (!task) return;
      currentDetailTaskId = taskId;

      const modal = document.getElementById('taskDetailModal');
      const cat = categoryMeta[task.category] || { name: 'Genel', icon: '📌', color: 'text-slate-400 bg-slate-800 border-slate-700' };
      
      document.getElementById('taskDetailCategoryBadge').innerHTML = `
        <span class="text-[11px] font-semibold px-2.5 py-1 rounded-lg border ${cat.color} flex items-center gap-1.5">
          ${cat.icon} ${cat.name}
        </span>
      `;

      document.getElementById('taskDetailText').innerText = task.text;

      const createdBy = task.created_by || { name: 'Ortak', avatar: '🐝' };
      const createdAt = task.created_at || 'Bilinmiyor';
      document.getElementById('taskDetailCreatedBy').innerHTML = `
        <span class="inline-flex items-center gap-1 bg-slate-800/80 px-2 py-0.5 rounded-md border border-slate-700">
          ${createdBy.avatar || '👤'} ${escapeHtml(createdBy.name)}
          <span class="text-[10px] text-slate-400 font-normal">(${createdAt})</span>
        </span>
      `;

      updateTaskDetailStatusUI(task);
      renderViewedByList(task.viewed_by || []);

      const viewMode = document.getElementById('taskDetailViewMode');
      const editMode = document.getElementById('taskDetailEditMode');
      if (viewMode) viewMode.classList.remove('hidden');
      if (editMode) editMode.classList.add('hidden');

      modal.classList.remove('hidden');

      // Sunucuya bu kullanıcının görevi gördüğünü bildir (Görüldü takibi)
      try {
        const res = await fetch('api.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Arilar-PIN': currentPin },
          body: JSON.stringify({ action: 'view_task', id: taskId })
        });
        const d = await res.json();
        if (d.success && d.task) {
          const idx = allTasks.findIndex(t => t.id === taskId);
          if (idx !== -1) allTasks[idx] = d.task;
          renderViewedByList(d.task.viewed_by || []);
          renderTasks();
        }
      } catch (e) {}
    }

    function enableTaskEditMode() {
      triggerHaptic('light');
      const task = allTasks.find(t => t.id === currentDetailTaskId);
      if (!task) return;

      const viewMode = document.getElementById('taskDetailViewMode');
      const editMode = document.getElementById('taskDetailEditMode');
      const textInput = document.getElementById('taskEditTextInput');
      const catSelect = document.getElementById('taskEditCategorySelect');

      if (textInput) textInput.value = task.text || '';
      if (catSelect) catSelect.value = task.category || 'market';

      if (viewMode) viewMode.classList.add('hidden');
      if (editMode) editMode.classList.remove('hidden');
      if (textInput) {
        setTimeout(() => {
          textInput.focus();
          textInput.setSelectionRange(textInput.value.length, textInput.value.length);
        }, 100);
      }
    }

    function cancelTaskEdit() {
      triggerHaptic('light');
      const viewMode = document.getElementById('taskDetailViewMode');
      const editMode = document.getElementById('taskDetailEditMode');
      if (viewMode) viewMode.classList.remove('hidden');
      if (editMode) editMode.classList.add('hidden');
    }

    async function saveTaskEdit(e) {
      if (e) e.preventDefault();
      triggerHaptic('medium');
      const textInput = document.getElementById('taskEditTextInput');
      const catSelect = document.getElementById('taskEditCategorySelect');
      const newText = (textInput ? textInput.value : '').trim();
      const newCat = catSelect ? catSelect.value : 'market';

      if (!newText) {
        showToast('Görev metni boş olamaz!');
        return;
      }

      try {
        const res = await fetch('api.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Arilar-PIN': currentPin },
          body: JSON.stringify({
            action: 'edit_task',
            id: currentDetailTaskId,
            text: newText,
            category: newCat
          })
        });
        const d = await res.json();
        if (d.success) {
          if (d.tasks) allTasks = d.tasks;
          else if (d.task) {
            const idx = allTasks.findIndex(t => t.id === currentDetailTaskId);
            if (idx !== -1) allTasks[idx] = d.task;
          }
          renderTasks();
          if (currentTab === 'home') renderHomeHub();

          openTaskDetailModal(currentDetailTaskId);
          showToast('Görev güncellendi ✏️✓');
        } else {
          showToast(d.message || 'Görev güncellenemedi');
        }
      } catch (err) {
        showToast('Bağlantı hatası');
      }
    }

    function updateTaskDetailStatusUI(task) {
      const statusEl = document.getElementById('taskDetailStatus');
      const toggleBtn = document.getElementById('taskDetailToggleBtn');
      const toggleText = document.getElementById('taskDetailToggleText');
      
      if (task.done) {
        const compBy = task.completed_by ? `${task.completed_by.avatar || '👤'} ${task.completed_by.name}` : 'Tamamlandı';
        const compAt = task.completed_at ? ` (${task.completed_at})` : '';
        statusEl.innerHTML = `<span class="text-emerald-400 font-bold flex items-center gap-1"><i class="fa-solid fa-check"></i> Tamamlandı</span> <span class="text-[11px] text-slate-400 font-normal ml-1">(${compBy}${compAt})</span>`;
        toggleText.innerText = 'Tekrar Yapılacak Yap';
        toggleBtn.className = 'flex-1 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs shadow-md transition active:scale-95 flex items-center justify-center gap-1.5';
      } else {
        statusEl.innerHTML = `<span class="text-amber-400 font-bold flex items-center gap-1"><i class="fa-solid fa-hourglass-half"></i> Yapılacak</span>`;
        toggleText.innerText = 'Tamamlandı Olarak İşaretle';
        toggleBtn.className = 'flex-1 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-md transition active:scale-95 flex items-center justify-center gap-1.5';
      }
    }

    function renderViewedByList(viewedBy) {
      const container = document.getElementById('taskDetailViewedBy');
      if (!viewedBy || viewedBy.length === 0) {
        container.innerHTML = `<span class="text-slate-500 text-[11px]">Henüz kimse detayları açmadı</span>`;
        return;
      }
      const usersMeta = {
        'Deniz': { avatar: '👨🏻‍💻', badge: 'bg-blue-500/20 text-blue-300 border-blue-500/30' },
        'Ece': { avatar: '👩🏻‍💼', badge: 'bg-rose-500/20 text-rose-300 border-rose-500/30' }
      };
      container.innerHTML = viewedBy.map(name => {
        const meta = usersMeta[name] || { avatar: '👤', badge: 'bg-slate-800 text-slate-300 border-slate-700' };
        return `
          <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-semibold ${meta.badge}">
            ${meta.avatar} ${escapeHtml(name)} <span class="text-[10px] text-emerald-400 font-mono">✓✓</span>
          </span>
        `;
      }).join('');
    }

    // --- 🍯 BUGÜN KOVANDA GÖREV İŞLEM MENÜSÜ İŞLEMLERİ ---
    let activeHoneyTaskId = null;

    function openHoneyTaskActionModal(taskId) {
      triggerHaptic('light');
      activeHoneyTaskId = taskId;
      const task = (allTasks || []).find(t => t.id === taskId);
      if (!task) return;

      const modal = document.getElementById('honeyTaskActionModal');
      const iconEl = document.getElementById('honeyActionTaskIcon');
      const textEl = document.getElementById('honeyActionTaskText');
      const toggleBtn = document.getElementById('honeyActionToggleBtn');
      const toggleIcon = document.getElementById('honeyActionToggleIcon');
      const toggleLabel = document.getElementById('honeyActionToggleLabel');

      if (textEl) textEl.innerText = task.text;
      if (iconEl) {
        iconEl.innerHTML = task.done
          ? `<svg width="22" height="24" viewBox="0 0 22 24" class="shrink-0"><polygon points="11,2 20.5,7.5 20.5,16.5 11,22 1.5,16.5 1.5,7.5" fill="#f59e0b" stroke="#f59e0b" stroke-width="2" stroke-linejoin="round" /></svg>`
          : `<svg width="22" height="24" viewBox="0 0 22 24" class="shrink-0"><polygon points="11,2 20.5,7.5 20.5,16.5 11,22 1.5,16.5 1.5,7.5" fill="none" stroke="#d49a37" stroke-width="2" stroke-linejoin="round" /></svg>`;
      }

      if (task.done) {
        if (toggleLabel) toggleLabel.innerText = 'Yapılmadı';
        if (toggleIcon) toggleIcon.innerText = '↺';
        if (toggleBtn) toggleBtn.className = 'py-2.5 px-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold text-[11px] flex flex-col items-center justify-center gap-1 active:scale-95 transition';
      } else {
        if (toggleLabel) toggleLabel.innerText = 'Yapıldı';
        if (toggleIcon) toggleIcon.innerText = '✓';
        if (toggleBtn) toggleBtn.className = 'py-2.5 px-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] flex flex-col items-center justify-center gap-1 active:scale-95 transition shadow-md shadow-amber-500/20';
      }

      if (modal) modal.classList.remove('hidden');
    }

    function closeHoneyTaskActionModal() {
      const modal = document.getElementById('honeyTaskActionModal');
      if (modal) modal.classList.add('hidden');
      activeHoneyTaskId = null;
    }

    async function handleHoneyActionToggle() {
      if (!activeHoneyTaskId) return;
      const taskId = activeHoneyTaskId;
      closeHoneyTaskActionModal();
      await toggleTask(taskId);
    }

    function handleHoneyActionEdit() {
      if (!activeHoneyTaskId) return;
      const taskId = activeHoneyTaskId;
      closeHoneyTaskActionModal();
      openTaskDetailModal(taskId);
      setTimeout(() => enableTaskEditMode(), 80);
    }

    async function handleHoneyActionDelete() {
      if (!activeHoneyTaskId) return;
      const taskId = activeHoneyTaskId;
      closeHoneyTaskActionModal();
      await deleteTask(taskId);
    }

    function closeTaskDetailModal() {
      document.getElementById('taskDetailModal').classList.add('hidden');
      currentDetailTaskId = null;
    }

    async function toggleTaskFromModal() {
      if (!currentDetailTaskId) return;
      await toggleTask(currentDetailTaskId);
      const updated = allTasks.find(t => t.id === currentDetailTaskId);
      if (updated) updateTaskDetailStatusUI(updated);
    }

    async function deleteTaskFromModal() {
      if (!currentDetailTaskId) return;
      const idToDelete = currentDetailTaskId;
      closeTaskDetailModal();
      await deleteTask(idToDelete);
    }

    async function addTask(e) {
      e.preventDefault();
      const input = document.getElementById('newTaskInput');
      const text = input.value.trim();
      if (!text) return;
      const selectedCat = document.querySelector('input[name="addCat"]:checked')?.value || 'market';
      input.value = '';
      if (navigator.vibrate) navigator.vibrate(30);

      try {
        const res = await fetch('api.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Arilar-PIN': currentPin },
          body: JSON.stringify({ action: 'add', text, category: selectedCat })
        });
        const d = await res.json();
        if (d.success) {
          allTasks = d.tasks;
          renderTasks();
          if (currentTab === 'home') renderHomeHub();
          showToast('Görev eklendi 🐝');
        }
      } catch (err) {}
    }

    async function toggleTask(id) {
      triggerHaptic('success');
      try {
        const res = await fetch('api.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Arilar-PIN': currentPin },
          body: JSON.stringify({ action: 'toggle', id })
        });
        const d = await res.json();
        if (d.success) {
          allTasks = d.tasks;
          renderTasks();
          if (currentTab === 'home') renderHomeHub();
          if (currentDetailTaskId === id) {
            const updated = allTasks.find(t => t.id === id);
            if (updated) updateTaskDetailStatusUI(updated);
          }
        }
      } catch (err) {}
    }

    async function deleteTask(id) {
      if (!confirm('Bu görevi silmek istiyor musunuz?')) return;
      try {
        const res = await fetch('api.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Arilar-PIN': currentPin },
          body: JSON.stringify({ action: 'delete', id })
        });
        const d = await res.json();
        if (d.success) {
          allTasks = d.tasks;
          renderTasks();
          if (currentTab === 'home') renderHomeHub();
          if (currentDetailTaskId === id) {
            closeTaskDetailModal();
          }
          showToast('Görev silindi 🗑️');
        }
      } catch (err) {}
    }

    // --- TAKVİM & ÖZEL GÜNLER FONKSİYONLARI ---
    function openEventModal(presetDate = '') {
      document.getElementById('evId').value = '';
      document.getElementById('evDate').value = presetDate || selectedDateStr;
      document.getElementById('evTime').value = '09:00';
      document.getElementById('evType').value = 'plan';
      document.getElementById('evRecurring').checked = false;
      document.getElementById('evTitle').value = '';
      document.getElementById('evNotes').value = '';
      const titleEl = document.getElementById('eventModalTitle');
      if (titleEl) titleEl.innerHTML = '<span>📅</span> Yeni Plan / Özel Gün';
      const delBtn = document.getElementById('evDeleteBtn');
      if (delBtn) delBtn.classList.add('hidden');
      const submitBtn = document.getElementById('evSubmitBtn');
      if (submitBtn) submitBtn.innerText = 'Kaydet 🐝';

      document.getElementById('eventModal').classList.remove('hidden');
      document.getElementById('evTitle').focus();
    }

    function openEditEventModal(id) {
      const ev = allEvents.find(e => e.id === id);
      if (!ev) return;
      document.getElementById('evId').value = ev.id;
      document.getElementById('evTitle').value = ev.title || '';
      document.getElementById('evDate').value = ev.date || selectedDateStr;
      document.getElementById('evTime').value = ev.time || '09:00';
      document.getElementById('evType').value = ev.type || 'plan';
      document.getElementById('evRecurring').checked = (ev.recurring === 'yearly');
      document.getElementById('evNotes').value = ev.notes || '';

      const titleEl = document.getElementById('eventModalTitle');
      if (titleEl) titleEl.innerHTML = '<span>✏️</span> Planı Düzenle';
      const delBtn = document.getElementById('evDeleteBtn');
      if (delBtn) delBtn.classList.remove('hidden');
      const submitBtn = document.getElementById('evSubmitBtn');
      if (submitBtn) submitBtn.innerText = 'Güncelle 💾';

      document.getElementById('eventModal').classList.remove('hidden');
      document.getElementById('evTitle').focus();
    }

    function deleteCurrentModalEvent() {
      const id = document.getElementById('evId').value;
      if (id) {
        closeEventModal();
        deleteEvent(id);
      }
    }

    function closeEventModal() {
      document.getElementById('eventModal').classList.add('hidden');
      document.getElementById('evId').value = '';
      document.getElementById('evTitle').value = '';
      document.getElementById('evNotes').value = '';
      const titleEl = document.getElementById('eventModalTitle');
      if (titleEl) titleEl.innerHTML = '<span>📅</span> Yeni Plan / Özel Gün';
      const delBtn = document.getElementById('evDeleteBtn');
      if (delBtn) delBtn.classList.add('hidden');
      const submitBtn = document.getElementById('evSubmitBtn');
      if (submitBtn) submitBtn.innerText = 'Kaydet 🐝';
    }

    async function saveNewEvent(e) {
      e.preventDefault();
      const id = document.getElementById('evId').value.trim();
      const title = document.getElementById('evTitle').value.trim();
      const date = document.getElementById('evDate').value;
      const time = document.getElementById('evTime').value;
      const type = document.getElementById('evType').value;
      const recurring = document.getElementById('evRecurring').checked ? 'yearly' : 'none';
      const notes = document.getElementById('evNotes').value.trim();

      try {
        const res = await fetch('api.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Arilar-PIN': currentPin },
          body: JSON.stringify({ action: 'add_event', id, title, date, time, type, recurring, notes })
        });
        const d = await res.json();
        if (d.success) {
          allEvents = d.events;
          closeEventModal();
          selectedDateStr = date;
          renderCalendar();
          renderCountdowns();
          renderSelectedDateEvents();
          showToast(id ? 'Plan güncellendi ✏️' : 'Özel gün kaydedildi 📅');
        }
      } catch (err) {
        showToast('Kayıt başarısız');
      }
    }

    async function deleteEvent(id) {
      if (!confirm('Bu etkinliği silmek istiyor musunuz?')) return;
      try {
        const res = await fetch('api.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Arilar-PIN': currentPin },
          body: JSON.stringify({ action: 'delete_event', id })
        });
        const d = await res.json();
        if (d.success) {
          allEvents = d.events;
          renderCalendar();
          renderCountdowns();
          renderSelectedDateEvents();
          showToast('Etkinlik silindi 🗑️');
        }
      } catch (err) {}
    }

    function changeMonth(delta) {
      calMonth += delta;
      if (calMonth < 0) { calMonth = 11; calYear--; }
      else if (calMonth > 11) { calMonth = 0; calYear++; }
      renderCalendar();
    }

    function renderCalendar() {
      document.getElementById('calMonthTitle').innerText = `${monthNamesTr[calMonth]} ${calYear}`;
      const grid = document.getElementById('calGrid');
      grid.innerHTML = '';

      const firstDayOfMonth = new Date(calYear, calMonth, 1).getDay(); // 0: Sun, 1: Mon
      const startOffset = (firstDayOfMonth === 0 ? 6 : firstDayOfMonth - 1); // Pazartesi 0
      const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();

      const todayStr = new Date().toISOString().split('T')[0];

      // Boşluklar
      for (let i = 0; i < startOffset; i++) {
        grid.innerHTML += `<div class="cal-day opacity-20 text-slate-600"></div>`;
      }

      // Günler
      for (let d = 1; d <= daysInMonth; d++) {
        const dStr = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        const isToday = (dStr === todayStr);
        const isSelected = (dStr === selectedDateStr);

        // Bu güne ait etkinlikler (yıllık tekrarları da dikkate al)
        const dayEvents = allEvents.filter(ev => {
          if (ev.date === dStr) return true;
          if (ev.recurring === 'yearly') {
            const evMonthDay = ev.date.substring(5);
            return dStr.endsWith(evMonthDay);
          }
          return false;
        });

        let dotsHtml = '';
        if (dayEvents.length > 0) {
          dotsHtml = `<div class="flex gap-0.5 mt-0.5">` + 
            dayEvents.slice(0, 3).map(ev => {
              const meta = eventTypes[ev.type] || { dot: '#f59e0b' };
              return `<span class="w-1.5 h-1.5 rounded-full" style="background:${meta.dot}"></span>`;
            }).join('') +
          `</div>`;
        }

        const cell = document.createElement('div');
        cell.className = `cal-day cursor-pointer ${isToday ? 'today' : ''} ${isSelected ? 'selected' : ''} hover:bg-slate-800/60`;
        cell.onclick = () => {
          selectedDateStr = dStr;
          renderCalendar();
          renderSelectedDateEvents();
        };
        cell.innerHTML = `<span class="${isToday ? 'text-amber-400 font-extrabold' : 'text-slate-200'}">${d}</span>${dotsHtml}`;
        grid.appendChild(cell);
      }
    }

    function renderCountdowns() {
      const container = document.getElementById('countdownContainer');
      const now = new Date();
      now.setHours(0,0,0,0);

      // Etkinliklerin yaklaşma sürelerini hesapla
      const upcoming = allEvents.map(ev => {
        let target = new Date(ev.date + 'T00:00:00');
        if (ev.recurring === 'yearly') {
          target.setFullYear(now.getFullYear());
          if (target < now) {
            target.setFullYear(now.getFullYear() + 1);
          }
        }
        const diffDays = Math.ceil((target - now) / (1000 * 60 * 60 * 24));
        return { ...ev, diffDays, nextDate: target };
      })
      .filter(ev => ev.diffDays >= 0)
      .sort((a, b) => a.diffDays - b.diffDays);

      if (upcoming.length === 0) {
        container.innerHTML = `<div class="text-xs text-slate-500 py-2">Yaklaşan özel gün bulunmuyor.</div>`;
        return;
      }

      container.innerHTML = upcoming.slice(0, 5).map(ev => {
        const meta = eventTypes[ev.type] || { name: 'Özel', icon: '📌', badge: 'bg-amber-500/20 text-amber-400' };
        let countdownText = ev.diffDays === 0 ? 'BUGÜN! 🎉' : `${ev.diffDays} gün kaldı`;
        let countClass = ev.diffDays <= 7 ? 'text-rose-400 font-extrabold animate-pulse' : 'text-amber-400 font-bold';

        return `
          <div onclick="openEditEventModal('${ev.id}')" class="glass min-w-[160px] max-w-[180px] rounded-2xl p-3 border border-slate-800 flex flex-col justify-between shrink-0 shadow-lg cursor-pointer hover:border-amber-500/50 active:scale-[0.98] transition" title="Düzenlemek veya silmek için dokunun">
            <div>
              <div class="flex items-center justify-between gap-1 mb-1">
                <span class="text-[10px] font-semibold px-2 py-0.5 rounded-md border ${meta.badge}">
                  ${meta.icon} ${meta.name}
                </span>
                <div class="flex items-center gap-1">
                  ${ev.recurring === 'yearly' ? '<span class="text-[9px] text-slate-500" title="Her Yıl">🔁</span>' : ''}
                  <span class="text-[10px] text-slate-400 hover:text-amber-400">✏️</span>
                </div>
              </div>
              <p class="text-xs font-bold text-white line-clamp-2 leading-snug mt-1">
                ${escapeHtml(ev.title)}
              </p>
            </div>
            <div class="mt-2 pt-1 border-t border-slate-800/80 flex items-center justify-between text-[11px]">
              <span class="${countClass}">${countdownText}</span>
              <span class="text-[10px] text-slate-500">${ev.date.substring(5)}</span>
            </div>
          </div>
        `;
      }).join('');
    }

    function renderSelectedDateEvents() {
      const container = document.getElementById('selectedDateEvents');
      const parts = selectedDateStr.split('-');
      const formattedTitle = `${parseInt(parts[2])} ${monthNamesTr[parseInt(parts[1]) - 1]} ${parts[0]}`;
      document.getElementById('selectedDateTitle').innerText = `${formattedTitle} Planları`;

      const dayEvents = allEvents.filter(ev => {
        if (ev.date === selectedDateStr) return true;
        if (ev.recurring === 'yearly') {
          return selectedDateStr.endsWith(ev.date.substring(5));
        }
        return false;
      });

      document.getElementById('selectedDateBadge').innerText = `${dayEvents.length} etkinlik`;

      if (dayEvents.length === 0) {
        container.innerHTML = `
          <div class="text-center py-4 text-slate-500 text-xs">
            Bu tarihte kayıtlı plan yok. 
            <button onclick="openEventModal('${selectedDateStr}')" class="text-amber-400 underline ml-1 font-semibold">+ Buraya Ekle</button>
          </div>
        `;
        return;
      }

      container.innerHTML = dayEvents.map(ev => {
        const meta = eventTypes[ev.type] || { name: 'Özel', icon: '📌', badge: 'bg-amber-500/20 text-amber-400' };
        const createdBy = ev.created_by ? `${ev.created_by.avatar} ${escapeHtml(ev.created_by.name)}` : null;
        return `
          <div class="glass rounded-xl p-2.5 flex items-start justify-between gap-2 border border-slate-800">
            <div class="flex items-start gap-2 min-w-0 flex-1">
              <span class="text-base">${meta.icon}</span>
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <h5 class="text-xs font-bold text-white">${escapeHtml(ev.title)}</h5>
                  ${ev.time ? `<span class="text-[10px] text-amber-400/90 font-mono">⏰ ${ev.time}</span>` : ''}
                  ${createdBy ? `<span class="text-[10px] text-slate-400 font-medium ml-1">(${createdBy})</span>` : ''}
                </div>
                ${ev.notes ? `<p class="text-[11px] text-slate-400 mt-0.5">${escapeHtml(ev.notes)}</p>` : ''}
              </div>
            </div>
            <div class="flex items-center gap-1 shrink-0">
              <button onclick="openEditEventModal('${ev.id}')" class="text-slate-400 hover:text-amber-400 p-1 text-xs" title="Düzenle">
                <i class="fa-solid fa-pen-to-square"></i>
              </button>
              <button onclick="deleteEvent('${ev.id}')" class="text-slate-500 hover:text-rose-400 p-1 text-xs" title="Sil">
                <i class="fa-regular fa-trash-can"></i>
              </button>
            </div>
          </div>
        `;
      }).join('');
    }

    function copyIcsLink() {
      const icsUrl = `${window.location.origin}${window.location.pathname.replace('index.html', '')}api.php?format=ics&pin=${currentPin}`;
      navigator.clipboard.writeText(icsUrl).then(() => {
        alert("📲 Takvim Abone Linki Kopyalandı!\n\nApple Takvim için:\nAyarlar > Takvim > Hesaplar > Hesap Ekle > Başka > Abone Olunan Takvim Ekle diyerek bu linki yapıştırın.\n\n" + icsUrl);
      }).catch(() => {
        prompt("Takvim Abone Linkiniz (Kopyalayıp Apple/Google Takvime yapıştırın):", icsUrl);
      });
    }

    function escapeHtml(text) {
      const d = document.createElement('div');
      d.innerText = text;
      return d.innerHTML;
    }

    function parseCurrency(val) {
      if (typeof val === 'number') return isNaN(val) ? 0 : val;
      if (!val) return 0;
      let s = val.toString().trim().replace(/[^\d.,-]/g, '');
      if (!s) return 0;
      if (s.indexOf('.') !== -1 && s.indexOf(',') !== -1) {
        if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
          s = s.replace(/\./g, '').replace(',', '.');
        } else {
          s = s.replace(/,/g, '');
        }
      } else {
        s = s.replace(',', '.');
      }
      const num = parseFloat(s);
      return isNaN(num) ? 0 : Math.round(num * 100) / 100;
    }

    function formatTRY(amount) {
      const num = parseCurrency(amount);
      return new Intl.NumberFormat('tr-TR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      }).format(num) + ' ₺';
    }

    // Akıllı ve Pil Dostu Senkronizasyon Motoru (Visibility-Aware)
    let syncIntervalId = null;

    function startSmartSync() {
      if (syncIntervalId) clearInterval(syncIntervalId);
      // Ön plandayken 15 saniyede bir hafif ETag kontrolü
      syncIntervalId = setInterval(() => {
        if (!document.hidden && currentPin && !isMovieDragging) {
          fetchData();
        }
      }, 15000);
    }

    function stopSmartSync() {
      if (syncIntervalId) {
        clearInterval(syncIntervalId);
        syncIntervalId = null;
      }
    }

    // Ekran kilitlendiğinde veya sekme arka plana geçtiğinde gereksiz ağ isteklerini kes
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        stopSmartSync();
      } else {
        if (currentPin) fetchData();
        startSmartSync();
      }
    });

    window.addEventListener('online', () => {
      updateOfflineIndicator(false);
      if (currentPin) fetchData();
    });

    window.addEventListener('offline', () => {
      updateOfflineIndicator(true);
    });

    startSmartSync();

    async function forceReload() {
      showToast('Uygulama güncelleniyor... 🔄');
      try {
        if ('caches' in window) {
          const keys = await caches.keys();
          await Promise.all(keys.map(k => caches.delete(k)));
        }
        if ('serviceWorker' in navigator) {
          const regs = await navigator.serviceWorker.getRegistrations();
          for (let r of regs) { await r.update(); }
        }
      } catch (e) {}
      setTimeout(() => {
        window.location.href = window.location.pathname + '?v=' + Date.now();
      }, 300);
    }

    function handleNotificationAction(action) {
      if (!action) return;
      if (action === 'respond_love_heart') {
        respondLove('💖', 'Aşkuma aşuğum! 💕');
      } else if (action === 'respond_love_kiss') {
        respondLove('💋', 'Kocaman öptüm aşkumu! 💋');
      } else if (action === 'kudos_heart') {
        sendKudosReaction('💛');
      } else if (action === 'kudos_hug') {
        sendKudosReaction('🫂');
      }
    }

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('sw.js?v=45').then(reg => {
        reg.update();
      }).catch(() => {});
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        window.location.reload();
      });
      navigator.serviceWorker.addEventListener('message', (event) => {
        if (event.data && event.data.type === 'NOTIFICATION_ACTION') {
          handleNotificationAction(event.data.action);
        }
      });
    }

    // URL'den gelen bildirim aksiyonunu kontrol et
    window.addEventListener('DOMContentLoaded', () => {
      const urlParams = new URLSearchParams(window.location.search);
      if (urlParams.has('notif_action')) {
        const act = urlParams.get('notif_action');
        setTimeout(() => handleNotificationAction(act), 600);
        history.replaceState({}, document.title, window.location.pathname);
      }
      const quickTitleInput = document.getElementById('quickExpenseTitle');
      if (quickTitleInput) {
        quickTitleInput.addEventListener('input', (e) => {
          const detectedCat = detectExpenseCategory(e.target.value);
          if (detectedCat) {
            setQuickExpCat(detectedCat);
          }
        });
      }
    });

    
    // --- YARDIMCI FORMAT FONKSİYONLARI ---
    function formatMoney(num) {
      const n = parseFloat(num) || 0;
      return n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ₺';
    }

    function calcDaysDiff(dateStr) {
      if (!dateStr) return null;
      const target = new Date(dateStr + 'T00:00:00');
      const now = new Date();
      now.setHours(0,0,0,0);
      return Math.ceil((target - now) / (1000 * 60 * 60 * 24));
    }

    // --- SESLE GÖREV EKLEME (SPEECH TO TEXT) ---
    function toggleVoiceInput() {
      const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!Speech) {
        alert('Tarayıcınız sesle yazdırmayı desteklemiyor. Lütfen Chrome, Edge veya Safari kullanın.');
        return;
      }

      const btn = document.getElementById('btnVoiceMic');
      const input = document.getElementById('newTaskInput');

      if (isSpeechListening && speechRecognitionInstance) {
        speechRecognitionInstance.stop();
        return;
      }

      try {
        speechRecognitionInstance = new Speech();
        speechRecognitionInstance.lang = 'tr-TR';
        speechRecognitionInstance.continuous = false;
        speechRecognitionInstance.interimResults = false;

        speechRecognitionInstance.onstart = () => {
          isSpeechListening = true;
          btn.className = 'w-9 h-9 rounded-xl bg-rose-500 text-white flex items-center justify-center text-sm shadow-lg shadow-rose-500/50 animate-pulse transition';
          btn.innerHTML = '<i class="fa-solid fa-microphone-lines"></i>';
          showToast('Dinleniyor... Konuşun 🎙️');
          if (navigator.vibrate) navigator.vibrate(30);
        };

        speechRecognitionInstance.onresult = (event) => {
          const text = event.results[0][0].transcript;
          if (text) {
            input.value = text;
            // Akıllı kategori tahmini
            const lower = text.toLowerCase();
            let cat = 'market';
            if (lower.includes('araba') || lower.includes('benzin') || lower.includes('mazot') || lower.includes('lastik') || lower.includes('muayene') || lower.includes('kasko') || lower.includes('sigorta')) {
              cat = 'araba';
            } else if (lower.includes('ilaç') || lower.includes('ilac') || lower.includes('eczane') || lower.includes('doktor') || lower.includes('hastane') || lower.includes('sağlık') || lower.includes('saglik') || lower.includes('vitamin') || lower.includes('tahlil') || lower.includes('medikal') || lower.includes('ağrı') || lower.includes('agri')) {
              cat = 'medikal';
            } else if (lower.includes('tamir') || lower.includes('montaj') || lower.includes('vida') || lower.includes('matkap') || lower.includes('boya') || lower.includes('ampul')) {
              cat = 'tamirat';
            } else if (lower.includes('temiz') || lower.includes('süpürge') || lower.includes('çamaşır') || lower.includes('bulaşık') || lower.includes('deterjan') || lower.includes('sil')) {
              cat = 'temizlik';
            } else if (lower.includes('hediye') || lower.includes('yıldönümü') || lower.includes('çiçek') || lower.includes('özel') || lower.includes('kutlama') || lower.includes('tatil')) {
              cat = 'ozel';
            } else {
              cat = 'market';
            }
            const radio = document.querySelector(`input[name="addCat"][value="${cat}"]`);
            if (radio) radio.checked = true;
            showToast(`🎙️ "${text}" algılandı!`);
          }
        };

        speechRecognitionInstance.onerror = (e) => {
          showToast('Ses algılanamadı, tekrar deneyin');
        };

        speechRecognitionInstance.onend = () => {
          isSpeechListening = false;
          btn.className = 'w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-amber-400 flex items-center justify-center text-sm transition';
          btn.innerHTML = '<i class="fa-solid fa-microphone"></i>';
        };

        speechRecognitionInstance.start();
      } catch (err) {
        showToast('Mikrofon başlatılamadı');
      }
    }

    // --- FİNANS & ORTAK GİDER FONKSİYONLARI ---
    function switchFinanceSubTab(sub) {
      financeSubTab = sub;
      const btnExp = document.getElementById('btn-sub-expenses');
      const btnChart = document.getElementById('btn-sub-chart');
      const btnBills = document.getElementById('btn-sub-bills');
      const boxExp = document.getElementById('financeSubExpenses');
      const boxChart = document.getElementById('financeSubChart');
      const boxBills = document.getElementById('financeSubBills');

      const activeCls = 'py-2 rounded-xl text-xs font-bold bg-amber-500 text-slate-950 shadow transition flex items-center justify-center gap-1';
      const inactiveCls = 'py-2 rounded-xl text-xs font-bold text-slate-400 hover:text-white transition flex items-center justify-center gap-1';

      if (btnExp) btnExp.className = (sub === 'expenses') ? activeCls : inactiveCls;
      if (btnChart) btnChart.className = (sub === 'chart') ? activeCls : inactiveCls;
      if (btnBills) btnBills.className = (sub === 'bills') ? activeCls : inactiveCls;

      if (boxExp) boxExp.classList.toggle('hidden', sub !== 'expenses');
      if (boxChart) boxChart.classList.toggle('hidden', sub !== 'chart');
      if (boxBills) boxBills.classList.toggle('hidden', sub !== 'bills');

      if (sub === 'chart') {
        renderExpenseChart();
      }
    }

    let expenseChartInstance = null;

    function renderExpenseChart(customList) {
      const expenses = allFinance.expenses || [];
      const now = new Date();
      const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      
      const list = customList || (expenses.filter(e => e.date && e.date.startsWith(currentMonthKey)).length > 0 
        ? expenses.filter(e => e.date && e.date.startsWith(currentMonthKey)) 
        : expenses);

      const chartMonthLabel = document.getElementById('chartMonthLabel');
      if (chartMonthLabel) {
        chartMonthLabel.innerText = `${monthNamesTr[now.getMonth()]} ${now.getFullYear()}`;
      }

      // Kategori toplamları
      const catTotals = {};
      let totalAmount = 0;
      let bTotal = 0;
      let eTotal = 0;
      let bCount = 0;
      let eCount = 0;
      let maxExpense = null;

      list.forEach(e => {
        const amt = parseFloat(e.amount) || 0;
        const cat = e.category || 'genel';
        catTotals[cat] = (catTotals[cat] || 0) + amt;
        totalAmount += amt;

        if (e.paid_by === 'Deniz') {
          bTotal += amt;
          bCount++;
        } else if (e.paid_by === 'Ece') {
          eTotal += amt;
          eCount++;
        } else {
          bTotal += amt / 2;
          eTotal += amt / 2;
        }

        if (!maxExpense || amt > (parseFloat(maxExpense.amount) || 0)) {
          maxExpense = e;
        }
      });

      // Ortadaki Toplam Tutar
      const centerTotal = document.getElementById('chartCenterTotal');
      if (centerTotal) centerTotal.innerText = formatMoney(totalAmount);

      // Deniz vs Ece Dağılımı
      const bPct = totalAmount > 0 ? Math.round((bTotal / totalAmount) * 100) : 0;
      const ePct = totalAmount > 0 ? 100 - bPct : 0;
      const chartMember1Total = document.getElementById('chartMember1Total');
      const chartMember2Total = document.getElementById('chartMember2Total');
      const chartMember1Meta = document.getElementById('chartMember1Meta');
      const chartMember2Meta = document.getElementById('chartMember2Meta');
      if (chartMember1Total) chartMember1Total.innerText = formatMoney(bTotal);
      if (chartMember2Total) chartMember2Total.innerText = formatMoney(eTotal);
      if (chartMember1Meta) chartMember1Meta.innerText = `%${bPct} • ${bCount} harcama`;
      if (chartMember2Meta) chartMember2Meta.innerText = `%${ePct} • ${eCount} harcama`;

      // En yüksek harcama
      const maxTitle = document.getElementById('chartMaxExpenseTitle');
      const maxAmt = document.getElementById('chartMaxExpenseAmount');
      const maxDate = document.getElementById('chartMaxExpenseDate');
      if (maxExpense && totalAmount > 0) {
        if (maxTitle) maxTitle.innerText = maxExpense.title;
        if (maxAmt) maxAmt.innerText = formatMoney(maxExpense.amount);
        if (maxDate) maxDate.innerText = `${maxExpense.date || ''} (${maxExpense.paid_by || ''})`;
      } else {
        if (maxTitle) maxTitle.innerText = 'Kayıt bulunamadı';
        if (maxAmt) maxAmt.innerText = '0 ₺';
        if (maxDate) maxDate.innerText = '-';
      }

      // Kategori Bilgi ve Renkleri
      const expCategoryInfo = {
        market: { name: 'Market & Gıda', icon: '🛒', color: '#f59e0b', barCls: 'bg-amber-500' },
        yemek: { name: 'Yeme - İçme', icon: '🍔', color: '#10b981', barCls: 'bg-emerald-500' },
        ev: { name: 'Ev & Yaşam', icon: '🏠', color: '#3b82f6', barCls: 'bg-blue-500' },
        fatura: { name: 'Fatura & Abonelik', icon: '📑', color: '#a855f7', barCls: 'bg-purple-500' },
        araba: { name: 'Araç & Ulaşım', icon: '🚗', color: '#f43f5e', barCls: 'bg-rose-500' },
        medikal: { name: 'Sağlık & Eczane', icon: '💊', color: '#06b6d4', barCls: 'bg-cyan-500' },
        alisveris: { name: 'Giyim & Alışveriş', icon: '🛍️', color: '#fb7185', barCls: 'bg-rose-400' },
        keyif: { name: 'Keyif & Sosyal', icon: '🎉', color: '#8b5cf6', barCls: 'bg-violet-500' },
        borc: { name: 'Borç & Kart Taksiti', icon: '💳', color: '#ef4444', barCls: 'bg-red-500' },
        gelir: { name: 'Gelir & Kazanç', icon: '💼', color: '#14b8a6', barCls: 'bg-teal-500' },
        ozel: { name: 'Özel & Çift', icon: '💍', color: '#ec4899', barCls: 'bg-pink-500' },
        genel: { name: 'Genel & Diğer', icon: '📦', color: '#64748b', barCls: 'bg-slate-500' }
      };

      // Sıralı Kategori Listesi
      const sortedCats = Object.keys(catTotals).sort((a, b) => catTotals[b] - catTotals[a]);
      const catListEl = document.getElementById('chartCategoryList');

      if (sortedCats.length === 0 || totalAmount === 0) {
        if (catListEl) catListEl.innerHTML = `<div class="text-center py-6 text-slate-500 text-xs">Henüz harcama kaydı yok.</div>`;
      } else if (catListEl) {
        catListEl.innerHTML = sortedCats.map(catKey => {
          const amt = catTotals[catKey];
          const pct = totalAmount > 0 ? Math.round((amt / totalAmount) * 100) : 0;
          const info = expCategoryInfo[catKey] || expCategoryInfo.genel;
          return `
            <div class="space-y-1">
              <div class="flex items-center justify-between text-xs">
                <span class="flex items-center gap-1.5 font-medium text-white">
                  <span>${info.icon}</span> ${info.name}
                </span>
                <div class="flex items-center gap-2">
                  <span class="font-mono font-bold text-slate-200">${formatMoney(amt)}</span>
                  <span class="text-[10px] font-bold text-slate-400 w-8 text-right font-mono">%${pct}</span>
                </div>
              </div>
              <div class="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
                <div class="${info.barCls} h-full rounded-full transition-all duration-500" style="width: ${pct}%"></div>
              </div>
            </div>
          `;
        }).join('');
      }

      // Chart.js Donut Çizimi
      const canvas = document.getElementById('expenseChartCanvas');
      if (!canvas || typeof Chart === 'undefined') return;

      if (expenseChartInstance) {
        expenseChartInstance.destroy();
        expenseChartInstance = null;
      }

      if (sortedCats.length === 0 || totalAmount === 0) {
        expenseChartInstance = new Chart(canvas, {
          type: 'doughnut',
          data: {
            labels: ['Harcama Yok'],
            datasets: [{
              data: [1],
              backgroundColor: ['#1e293b'],
              borderWidth: 0
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '76%',
            plugins: { legend: { display: false }, tooltip: { enabled: false } }
          }
        });
        return;
      }

      const labels = sortedCats.map(c => (expCategoryInfo[c] || expCategoryInfo.genel).name);
      const data = sortedCats.map(c => catTotals[c]);
      const bgColors = sortedCats.map(c => (expCategoryInfo[c] || expCategoryInfo.genel).color);

      expenseChartInstance = new Chart(canvas, {
        type: 'doughnut',
        data: {
          labels: labels,
          datasets: [{
            data: data,
            backgroundColor: bgColors,
            borderColor: '#090d16',
            borderWidth: 2,
            hoverOffset: 4
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '72%',
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: function(ctx) {
                  const val = ctx.raw || 0;
                  const p = totalAmount > 0 ? Math.round((val / totalAmount) * 100) : 0;
                  return ` ${ctx.label}: ${formatMoney(val)} (%${p})`;
                }
              }
            }
          }
        }
      });
    }

    let currentExpenseCategoryFilter = 'all';
    let currentExpensePayerFilter = 'all';

    const expCategories = {
      market: { name: 'Market & Gıda', icon: '🛒', color: 'bg-amber-500/10 text-amber-400 border-amber-500/20' },
      yemek: { name: 'Yeme & İçme', icon: '🍔', color: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' },
      ev: { name: 'Ev & Yaşam', icon: '🏠', color: 'bg-blue-500/10 text-blue-400 border-blue-500/20' },
      fatura: { name: 'Fatura & Abonelik', icon: '📑', color: 'bg-purple-500/10 text-purple-400 border-purple-500/20' },
      araba: { name: 'Araç (34ABC123)', icon: '🚗', color: 'bg-rose-500/10 text-rose-400 border-rose-500/20' },
      medikal: { name: 'Sağlık & Eczane', icon: '💊', color: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20' },
      alisveris: { name: 'Giyim & Alışveriş', icon: '🛍️', color: 'bg-pink-500/10 text-pink-400 border-pink-500/20' },
      keyif: { name: 'Keyif & Sosyal', icon: '🎉', color: 'bg-violet-500/10 text-violet-400 border-violet-500/20' },
      borc: { name: 'Borç & Taksit', icon: '🏷️', color: 'bg-red-500/10 text-red-400 border-red-500/20' },
      pazaryeri: { name: 'Pazaryerleri (Trendyol / Hepsi.)', icon: '📦', color: 'bg-orange-500/10 text-orange-400 border-orange-500/20' },
      kredikarti: { name: 'Kredi Kartı Ödemesi', icon: '💳', color: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20' },
      gelir: { name: 'Gelir & Kazanç', icon: '💼', color: 'bg-teal-500/10 text-teal-400 border-teal-500/20' },
      ozel: { name: 'Özel & Çift', icon: '💍', color: 'bg-pink-500/10 text-pink-400 border-pink-500/20' },
      genel: { name: 'Genel & Diğer', icon: '📦', color: 'bg-slate-800 text-slate-300 border-slate-700' }
    };

    function renderBudgetMeter(totalSpent) {
      const budgetTarget = parseFloat(allFinance.budget_target) || 35000;
      const spent = totalSpent || 0;
      const remaining = budgetTarget - spent;
      const spentPct = budgetTarget > 0 ? Math.round((spent / budgetTarget) * 100) : 0;
      const visualPct = Math.min(spentPct, 100);

      const spentEl = document.getElementById('budgetSpentAmount');
      const remEl = document.getElementById('budgetRemainingAmount');
      const pctEl = document.getElementById('budgetSpentPct');
      const targetEl = document.getElementById('budgetTargetAmount');
      const barEl = document.getElementById('budgetProgressBar');
      const badgeEl = document.getElementById('budgetStatusBadge');
      const daysTextEl = document.getElementById('budgetDaysLeftText');
      const dailyEl = document.getElementById('budgetDailyAllowance');

      if (spentEl) spentEl.innerText = formatMoney(spent);
      if (remEl) {
        if (remaining >= 0) {
          remEl.innerText = formatMoney(remaining);
          remEl.className = 'text-lg font-black text-emerald-400 font-mono';
        } else {
          remEl.innerText = `-${formatMoney(Math.abs(remaining))}`;
          remEl.className = 'text-lg font-black text-rose-400 font-mono';
        }
      }
      if (pctEl) pctEl.innerText = `%${spentPct} harcandı`;
      if (targetEl) targetEl.innerText = `Hedef: ${formatMoney(budgetTarget)}`;

      if (barEl) {
        barEl.style.width = `${visualPct}%`;
        if (spentPct <= 70) {
          barEl.className = 'bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-400 h-full rounded-full transition-all duration-700 shadow-sm';
        } else if (spentPct <= 90) {
          barEl.className = 'bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-400 h-full rounded-full transition-all duration-700 shadow-sm';
        } else {
          barEl.className = 'bg-gradient-to-r from-rose-500 via-red-600 to-rose-400 h-full rounded-full transition-all duration-700 shadow-sm';
        }
      }

      if (badgeEl) {
        if (spentPct <= 70) {
          badgeEl.innerText = '🟢 Dengeli';
          badgeEl.className = 'text-[10px] px-2 py-0.5 rounded-full font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30';
        } else if (spentPct <= 90) {
          badgeEl.innerText = '🟡 Dikkatli';
          badgeEl.className = 'text-[10px] px-2 py-0.5 rounded-full font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30';
        } else if (remaining >= 0) {
          badgeEl.innerText = '🟠 Kritik Sınır';
          badgeEl.className = 'text-[10px] px-2 py-0.5 rounded-full font-bold bg-orange-500/20 text-orange-300 border border-orange-500/30';
        } else {
          badgeEl.innerText = '🔴 Limit Aşıldı';
          badgeEl.className = 'text-[10px] px-2 py-0.5 rounded-full font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30';
        }
      }

      // Kalan gün ve günlük limit hesabı
      const now = new Date();
      const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
      const daysLeft = Math.max(daysInMonth - now.getDate() + 1, 1);
      if (daysTextEl) daysTextEl.innerText = `Ayın bitmesine ${daysLeft} gün var`;

      const dailyAllowance = remaining > 0 ? remaining / daysLeft : 0;
      if (dailyEl) dailyEl.innerText = `${formatMoney(dailyAllowance)} / gün`;
    }

    function setExpenseCatFilter(cat) {
      triggerHaptic('light');
      currentExpenseCategoryFilter = cat;
      const container = document.getElementById('expenseCatFilterContainer');
      if (container) {
        container.querySelectorAll('.cat-chip').forEach(btn => {
          if (btn.getAttribute('data-filter-cat') === cat) {
            btn.classList.add('active');
          } else {
            btn.classList.remove('active');
          }
        });
      }
      renderExpenseList(allFinance.expenses || []);
    }

    function setExpensePayerFilter(payer) {
      triggerHaptic('light');
      currentExpensePayerFilter = payer;
      const btnAll = document.getElementById('payerFilterAll');
      const btnMember1 = document.getElementById('payerFilterMember1');
      const btnMember2 = document.getElementById('payerFilterMember2');

      [btnAll, btnMember1, btnMember2].forEach(b => {
        if (b) b.className = 'py-1.5 rounded-xl text-slate-400 hover:text-white transition';
      });

      if (payer === 'Deniz' && btnMember1) {
        btnMember1.className = 'py-1.5 rounded-xl bg-blue-500 text-white shadow font-bold transition';
      } else if (payer === 'Ece' && btnMember2) {
        btnMember2.className = 'py-1.5 rounded-xl bg-rose-500 text-white shadow font-bold transition';
      } else if (btnAll) {
        btnAll.className = 'py-1.5 rounded-xl bg-amber-500 text-slate-950 font-bold transition';
      }

      renderExpenseList(allFinance.expenses || []);
    }

    function openBudgetModal() {
      triggerHaptic('light');
      const targetInput = document.getElementById('budgetInputTarget');
      const incomeInput = document.getElementById('budgetInputIncome');
      if (targetInput) targetInput.value = allFinance.budget_target || 35000;
      if (incomeInput) incomeInput.value = allFinance.monthly_income || '';
      document.getElementById('budgetModal').classList.remove('hidden');
      if (targetInput) setTimeout(() => targetInput.focus(), 50);
    }

    function closeBudgetModal() {
      document.getElementById('budgetModal').classList.add('hidden');
    }

    async function handleSaveBudgetSettings(e) {
      if (e) e.preventDefault();
      triggerHaptic('medium');
      const targetInput = document.getElementById('budgetInputTarget');
      const incomeInput = document.getElementById('budgetInputIncome');
      const budget_target = parseCurrency(targetInput ? targetInput.value : '35000');
      const monthly_income = parseCurrency(incomeInput ? incomeInput.value : '0');

      if (budget_target <= 0) {
        showToast('Lütfen geçerli bir bütçe hedefi girin');
        return;
      }

      try {
        const res = await fetch('api.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Arilar-PIN': currentPin },
          body: JSON.stringify({ action: 'save_budget_settings', budget_target, monthly_income })
        });
        const d = await res.json();
        if (d.success) {
          allFinance = d.finance;
          closeBudgetModal();
          renderFinance();
          showToast('Aylık bütçe hedefi güncellendi 🎯');
        } else {
          showToast(d.message || 'Hata oluştu');
        }
      } catch (err) {
        showToast('Bağlantı hatası');
      }
    }

    function renderFinance() {
      const expenses = allFinance.expenses || [];
      const bills = allFinance.bills || [];

      document.getElementById('countExpenses').innerText = expenses.length;
      document.getElementById('countBills').innerText = bills.length;

      const now = new Date();
      const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      document.getElementById('financeCurrentMonth').innerText = `${monthNamesTr[now.getMonth()]} ${now.getFullYear()}`;

      // Bu ayki harcamaları filtrele (bu ay yoksa genel harcamaları hesapla)
      const currentMonthExpenses = expenses.filter(e => e.date && e.date.startsWith(currentMonthKey));
      const calcList = currentMonthExpenses.length > 0 ? currentMonthExpenses : expenses;

      let member1Total = 0;
      let member2Total = 0;
      calcList.forEach(e => {
        const amt = parseFloat(e.amount) || 0;
        const payer = e.paid_by || e.payer;
        if (payer === 'Deniz') member1Total += amt;
        else if (payer === 'Ece') member2Total += amt;
        else { member1Total += amt / 2; member2Total += amt / 2; }
      });

      const totalSpent = member1Total + member2Total;

      document.getElementById('financeTotalSpent').innerText = formatMoney(totalSpent);
      document.getElementById('financeExpenseCount').innerText = `${calcList.length} Harcama`;
      document.getElementById('financeMember1Paid').innerText = formatMoney(member1Total);
      document.getElementById('financeMember2Paid').innerText = formatMoney(member2Total);

      // Bütçe Metresi
      renderBudgetMeter(totalSpent);

      // Dağılım Çubuğu
      const member1Pct = totalSpent > 0 ? Math.round((member1Total / totalSpent) * 100) : 50;
      const member2Pct = 100 - member1Pct;
      document.getElementById('financeMember1Bar').style.width = `${member1Pct}%`;
      document.getElementById('financeMember2Bar').style.width = `${member2Pct}%`;

      // Ev Bütçesi Özeti
      const settleText = document.getElementById('financeSettlementText');
      const settleBox = document.getElementById('financeSettlementBox');
      if (totalSpent === 0) {
        settleText.innerHTML = `Henüz bu aya ait bir ev harcaması kaydedilmedi.`;
        settleBox.className = 'p-3 rounded-2xl bg-slate-900/90 border border-slate-800 flex items-center gap-2.5 text-xs';
      } else {
        settleText.innerHTML = `🏠 Evimizin bu ayki tüm giderleri el birliğiyle karşılandı. Harika bir ortak bütçe yönetimi! ❤️`;
        settleBox.className = 'p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-200 flex items-center gap-2.5 text-xs';
      }

      renderExpenseList(expenses);
      renderBillsList(bills, currentMonthKey);
      renderExpenseChart(calcList);
    }

    function renderExpenseList(expenses) {
      const container = document.getElementById('expenseListContainer');
      const summaryEl = document.getElementById('activeFilterSummary');
      const labelEl = document.getElementById('activeFilterLabel');
      const totalEl = document.getElementById('activeFilterTotal');

      if (!expenses || expenses.length === 0) {
        if (summaryEl) summaryEl.classList.add('hidden');
        container.innerHTML = `<div class="text-center py-10 text-slate-500 text-xs">Henüz harcama eklenmedi.</div>`;
        return;
      }

      // Filtreleme
      let filtered = expenses.slice();
      if (currentExpenseCategoryFilter !== 'all') {
        filtered = filtered.filter(e => (e.category || 'genel') === currentExpenseCategoryFilter);
      }
      if (currentExpensePayerFilter !== 'all') {
        filtered = filtered.filter(e => (e.paid_by === currentExpensePayerFilter || e.payer === currentExpensePayerFilter));
      }

      // Tarihe göre yeniden eskiye sıralama (en yeni harcama en üstte)
      filtered.sort((a, b) => {
        const dateA = a.date || a.created_at || '';
        const dateB = b.date || b.created_at || '';
        if (dateB !== dateA) return dateB.localeCompare(dateA);
        return (b.id || '').localeCompare(a.id || '');
      });

      // Aktif Filtre Özeti
      if (currentExpenseCategoryFilter !== 'all' || currentExpensePayerFilter !== 'all') {
        if (summaryEl) summaryEl.classList.remove('hidden');
        const filterSubtotal = filtered.reduce((sum, e) => sum + (parseFloat(e.amount) || 0), 0);
        const catName = currentExpenseCategoryFilter === 'all' 
          ? 'Tüm kategoriler' 
          : (expCategories[currentExpenseCategoryFilter]?.name || currentExpenseCategoryFilter);
        const payerName = currentExpensePayerFilter === 'all' ? '' : ` • ${currentExpensePayerFilter}`;
        if (labelEl) labelEl.innerText = `${catName}${payerName}`;
        if (totalEl) totalEl.innerText = `${formatMoney(filterSubtotal)} (${filtered.length} kayıt)`;
      } else {
        if (summaryEl) summaryEl.classList.add('hidden');
      }

      if (filtered.length === 0) {
        container.innerHTML = `<div class="text-center py-8 text-slate-500 text-xs">Seçili filtreye uygun harcama bulunamadı.</div>`;
        return;
      }

      container.innerHTML = filtered.map(e => {
        const cat = expCategories[e.category] || expCategories.genel;
        const payer = e.paid_by || e.payer || 'Deniz';
        const isMember1 = payer === 'Deniz';
        const payerBadge = isMember1 
          ? `<span class="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-500/15 text-blue-300 border border-blue-500/30">👨🏻‍💻 Deniz</span>`
          : `<span class="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-300 border border-rose-500/30">👩🏻‍💼 Ece</span>`;

        return `
          <div class="glass rounded-2xl p-3 flex items-center justify-between gap-3 border border-slate-800">
            <div class="flex items-center gap-2.5 min-w-0">
              <div class="w-9 h-9 rounded-xl flex items-center justify-center text-base border shrink-0 ${cat.color}">
                ${cat.icon}
              </div>
              <div class="min-w-0">
                <h5 class="text-xs font-bold text-white truncate">${escapeHtml(e.title)}</h5>
                <div class="flex items-center gap-2 mt-0.5 text-[10px] text-slate-400">
                  ${payerBadge}
                  <span class="text-[10px] text-slate-500">•</span>
                  <span class="text-[10px] text-slate-400 font-medium">${cat.name}</span>
                  <span class="text-[10px] text-slate-500">•</span>
                  <span>${e.date || ''}</span>
                </div>
              </div>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <span class="font-bold text-sm text-emerald-400 font-mono">${formatMoney(e.amount)}</span>
              <button onclick="deleteExpense('${e.id}')" class="text-slate-500 hover:text-rose-400 p-1.5 active:scale-90 transition" title="Sil">
                <i class="fa-regular fa-trash-can text-xs"></i>
              </button>
            </div>
          </div>
        `;
      }).join('');
    }

    function renderBillsList(bills, currentMonthKey) {
      const container = document.getElementById('billsListContainer');
      if (bills.length === 0) {
        container.innerHTML = `<div class="text-center py-10 text-slate-500 text-xs">Kayıtlı sabit fatura yok.</div>`;
        return;
      }

      let paidCount = 0;
      let pendingAmount = 0;

      const html = bills.map(b => {
        const isPaid = b.paid_months && b.paid_months[currentMonthKey];
        if (isPaid) {
          paidCount++;
        } else {
          pendingAmount += parseFloat(b.amount) || 0;
        }

        const paidInfo = isPaid ? b.paid_months[currentMonthKey] : null;
        const paidByText = paidInfo ? `${paidInfo.paid_by} ödedi` : 'Bekliyor';

        return `
          <div class="glass rounded-2xl p-3 flex items-center justify-between gap-3 border ${isPaid ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-slate-800'}">
            <div class="flex items-center gap-3 min-w-0">
              <input type="checkbox" ${isPaid ? 'checked' : ''} onchange="toggleBill('${b.id}')" class="custom-check shrink-0 cursor-pointer" title="Ödendi olarak işaretle">
              <div class="min-w-0">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <h5 class="text-xs font-bold ${isPaid ? 'text-slate-400 line-through' : 'text-white'} truncate">${escapeHtml(b.title)}</h5>
                  <span class="text-[10px] px-1.5 py-0.2 rounded bg-slate-800 text-slate-400 font-mono">Her ayın ${b.due_day}'i</span>
                </div>
                <div class="text-[10px] mt-0.5 ${isPaid ? 'text-emerald-400 font-semibold' : 'text-amber-400/90'}">
                  ${isPaid ? `✓ ${paidByText}` : '⏳ Bu ay henüz ödenmedi'}
                </div>
              </div>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <span class="font-bold text-xs font-mono ${isPaid ? 'text-slate-500' : 'text-white'}">${b.amount ? formatMoney(b.amount) : 'Değişken'}</span>
              <button onclick="deleteBill('${b.id}')" class="text-slate-500 hover:text-rose-400 p-1.5 active:scale-90 transition">
                <i class="fa-regular fa-trash-can text-xs"></i>
              </button>
            </div>
          </div>
        `;
      }).join('');

      document.getElementById('billsStatusSummary').innerText = `${paidCount} / ${bills.length} fatura ödendi`;
      document.getElementById('billsPendingAmount').innerText = formatMoney(pendingAmount);
      container.innerHTML = html;
    }

    function detectExpenseCategory(text) {
      if (!text) return null;
      const t = text.toLowerCase();
      if (t.includes('migros') || t.includes('a101') || t.includes('bim') || t.includes('şok') || t.includes('sok') || t.includes('market') || t.includes('file') || t.includes('carrefour') || t.includes('manav') || t.includes('kasap') || t.includes('fırın') || t.includes('firin') || t.includes('bakkal') || t.includes('şarküteri') || t.includes('sarkuteri')) {
        return 'market';
      }
      if (t.includes('restoran') || t.includes('cafe') || t.includes('kafe') || t.includes('kahve') || t.includes('starbucks') || t.includes('yemeksepeti') || t.includes('yemek sepeti') || t.includes('getir') || t.includes('döner') || t.includes('doner') || t.includes('kebap') || t.includes('burger') || t.includes('pizza') || t.includes('lahmacun') || t.includes('tatlı') || t.includes('tatli') || t.includes('pasta') || t.includes('lokanta')) {
        return 'yemek';
      }
      if (t.includes('benzin') || t.includes('mazot') || t.includes('shell') || t.includes('opet') || t.includes('bp') || t.includes('petrol') || t.includes('otopark') || t.includes('hgs') || t.includes('ogs') || t.includes('tünel') || t.includes('tunel') || t.includes('avrasya') || t.includes('köprü') || t.includes('kopru') || t.includes('oto') || t.includes('lastik') || t.includes('muayene') || t.includes('tamir') || t.includes('yıkama') || t.includes('yikama')) {
        return 'araba';
      }
      if (t.includes('kira') || t.includes('aidat') || t.includes('ikea') || t.includes('koçtaş') || t.includes('koctas') || t.includes('bauhaus') || t.includes('mobilya') || t.includes('perde') || t.includes('halı') || t.includes('hali') || t.includes('temizlik') || t.includes('deterjan') || t.includes('tencere') || t.includes('tava') || t.includes('banyo') || t.includes('mutfak')) {
        return 'ev';
      }
      if (t.includes('fatura') || t.includes('türknet') || t.includes('turknet') || t.includes('superonline') || t.includes('turkcell') || t.includes('vodafone') || t.includes('telekom') || t.includes('iski') || t.includes('bedaş') || t.includes('bedas') || t.includes('igdaş') || t.includes('igdas') || t.includes('enerjisa') || t.includes('elektrik') || t.includes('doğalgaz') || t.includes('dogalgaz') || t.includes('netflix') || t.includes('spotify') || t.includes('youtube') || t.includes('icloud') || t.includes('chatgpt') || t.includes('abonelik')) {
        return 'fatura';
      }
      if (t.includes('eczane') || t.includes('ilaç') || t.includes('ilac') || t.includes('doktor') || t.includes('hastane') || t.includes('sağlık') || t.includes('saglik') || t.includes('vitamin') || t.includes('medikal') || t.includes('tahlil') || t.includes('ağrı') || t.includes('agri') || t.includes('diş') || t.includes('dis') || t.includes('klinik') || t.includes('optik') || t.includes('gözlük') || t.includes('gozluk') || t.includes('watsons') || t.includes('gratis')) {
        return 'medikal';
      }
      if (t.includes('zara') || t.includes('mango') || t.includes('pull&bear') || t.includes('bershka') || t.includes('mavi') || t.includes('koton') || t.includes('boyner') || t.includes('trendyol') || t.includes('amazon') || t.includes('hepsiburada') || t.includes('giyim') || t.includes('kıyafet') || t.includes('kiyafet') || t.includes('ayakkabı') || t.includes('ayakkabi') || t.includes('çanta') || t.includes('canta') || t.includes('saat') || t.includes('teknosa') || t.includes('mediamarkt')) {
        return 'alisveris';
      }
      if (t.includes('sinema') || t.includes('tiyatro') || t.includes('konser') || t.includes('biletix') || t.includes('passo') || t.includes('tatil') || t.includes('otel') || t.includes('booking') || t.includes('airbnb') || t.includes('eğlence') || t.includes('eglence') || t.includes('bira') || t.includes('şarap') || t.includes('sarap') || t.includes('pub') || t.includes('bar')) {
        return 'keyif';
      }
      if (t.includes('kredi kartı') || t.includes('kredi kart') || t.includes('kart borcu') || t.includes('ekstre') || t.includes('taksit') || t.includes('kredi ödemesi') || t.includes('kredi odemesi') || t.includes('borç') || t.includes('borc')) {
        return 'borc';
      }
      if (t.includes('maaş') || t.includes('maas') || t.includes('avans') || t.includes('prim') || t.includes('bonus') || t.includes('alacak') || t.includes('gelir') || t.includes('ek iş') || t.includes('ek is') || t.includes('freelance') || t.includes('harçlık') || t.includes('harclik')) {
        return 'gelir';
      }
      if (t.includes('yıldönümü') || t.includes('yildonumu') || t.includes('doğum günü') || t.includes('dogum gunu') || t.includes('çiçek') || t.includes('cicek') || t.includes('hediye') || t.includes('sürpriz') || t.includes('surpriz') || t.includes('aşk') || t.includes('ask') || t.includes('özel') || t.includes('ozel')) {
        return 'ozel';
      }
      return null;
    }

    function openExpenseModal() {
      document.getElementById('expDate').value = new Date().toISOString().split('T')[0];
      if (currentUser) {
        const paidBySelect = document.getElementById('expPaidBy');
        if (paidBySelect) paidBySelect.value = currentUser.name;
      }
      const titleInput = document.getElementById('expTitle');
      if (titleInput && !titleInput.dataset.listenerAttached) {
        titleInput.dataset.listenerAttached = 'true';
        titleInput.addEventListener('input', (e) => {
          const detectedCat = detectExpenseCategory(e.target.value);
          const catSelect = document.getElementById('expCategory');
          if (detectedCat && catSelect) {
            catSelect.value = detectedCat;
          }
        });
      }
      document.getElementById('expenseModal').classList.remove('hidden');
      document.getElementById('expAmount').focus();
    }

    function closeExpenseModal() {
      document.getElementById('expenseModal').classList.add('hidden');
      document.getElementById('expAmount').value = '';
      document.getElementById('expTitle').value = '';
    }

    async function saveNewExpense(e) {
      e.preventDefault();
      const amount = parseCurrency(document.getElementById('expAmount').value);
      if (amount <= 0) {
        showToast('Lütfen geçerli bir tutar girin');
        return;
      }
      const title = document.getElementById('expTitle').value.trim();
      const category = document.getElementById('expCategory').value;
      const paid_by = document.getElementById('expPaidBy').value;
      const date = document.getElementById('expDate').value;

      try {
        const res = await fetch('api.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Arilar-PIN': currentPin },
          body: JSON.stringify({ action: 'add_expense', title, amount, category, paid_by, date })
        });
        const d = await res.json();
        if (d.success) {
          allFinance = d.finance;
          closeExpenseModal();
          renderFinance();
          showToast('Harcama kaydedildi 💸');
        } else {
          showToast(d.message || 'Hata oluştu');
        }
      } catch (err) {
        showToast('Bağlantı hatası');
      }
    }

    async function deleteExpense(id) {
      if (!confirm('Bu harcamayı silmek istiyor musunuz?')) return;
      try {
        const res = await fetch('api.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Arilar-PIN': currentPin },
          body: JSON.stringify({ action: 'delete_expense', id })
        });
        const d = await res.json();
        if (d.success) {
          allFinance = d.finance;
          renderFinance();
          showToast('Harcama silindi');
        }
      } catch (err) {}
    }

    function openBillModal() {
      document.getElementById('billModal').classList.remove('hidden');
      document.getElementById('billTitle').focus();
    }

    function closeBillModal() {
      document.getElementById('billModal').classList.add('hidden');
      document.getElementById('billTitle').value = '';
      document.getElementById('billAmount').value = '';
    }

    async function saveNewBill(e) {
      e.preventDefault();
      const title = document.getElementById('billTitle').value.trim();
      const amount = parseCurrency(document.getElementById('billAmount').value);
      const due_day = parseInt(document.getElementById('billDueDay').value, 10) || 15;
      const category = document.getElementById('billCategory').value;

      try {
        const res = await fetch('api.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Arilar-PIN': currentPin },
          body: JSON.stringify({ action: 'add_bill', title, amount, due_day, category })
        });
        const d = await res.json();
        if (d.success) {
          allFinance = d.finance;
          closeBillModal();
          renderFinance();
          showToast('Fatura eklendi 📑');
        }
      } catch (err) {}
    }

    async function toggleBill(id) {
      const now = new Date();
      const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      try {
        const res = await fetch('api.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Arilar-PIN': currentPin },
          body: JSON.stringify({ action: 'toggle_bill', id, month: currentMonthKey })
        });
        const d = await res.json();
        if (d.success) {
          allFinance = d.finance;
          renderFinance();
          showToast('Fatura güncellendi');
        }
      } catch (err) {}
    }

    async function deleteBill(id) {
      if (!confirm('Bu faturayı kaldırmak istiyor musunuz?')) return;
      try {
        const res = await fetch('api.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Arilar-PIN': currentPin },
          body: JSON.stringify({ action: 'delete_bill', id })
        });
        const d = await res.json();
        if (d.success) {
          allFinance = d.finance;
          renderFinance();
          showToast('Fatura silindi');
        }
      } catch (err) {}
    }

    // --- ARAÇ (34ABC123) DEFTERİ FONKSİYONLARI ---
    function switchGarageSubTab(sub) {
      garageSubTab = sub;
      const btnVeh = document.getElementById('btn-sub-vehicle');
      const btnWar = document.getElementById('btn-sub-warranties');
      const boxVeh = document.getElementById('garageSubVehicle');
      const boxWar = document.getElementById('garageSubWarranties');

      if (sub === 'vehicle') {
        btnVeh.className = 'flex-1 py-2 rounded-xl text-xs font-bold bg-amber-500 text-slate-950 shadow transition';
        btnWar.className = 'flex-1 py-2 rounded-xl text-xs font-bold text-slate-400 hover:text-white transition';
        boxVeh.classList.remove('hidden');
        boxWar.classList.add('hidden');
      } else {
        btnWar.className = 'flex-1 py-2 rounded-xl text-xs font-bold bg-amber-500 text-slate-950 shadow transition';
        btnVeh.className = 'flex-1 py-2 rounded-xl text-xs font-bold text-slate-400 hover:text-white transition';
        boxWar.classList.remove('hidden');
        boxVeh.classList.add('hidden');
      }
    }

    function renderVehicle() {
      const v = allVehicles || {};
      document.getElementById('cardVehPlate').innerText = v.plate || '34 ABC 123';
      document.getElementById('cardVehBrand').innerText = v.brand || 'Örnek Araç';
      document.getElementById('cardVehNotes').innerText = v.notes || 'Not bulunmuyor.';
      
      const curKm = parseInt(v.current_km, 10) || 0;
      const nextOilKm = parseInt(v.next_oil_km, 10) || 0;
      document.getElementById('cardVehKm').innerText = curKm.toLocaleString('tr-TR') + ' km';
      document.getElementById('cardVehNextOil').innerText = nextOilKm.toLocaleString('tr-TR') + ' km';

      const kmRemaining = nextOilKm - curKm;
      const oilRemEl = document.getElementById('cardVehOilRemaining');
      const oilBarEl = document.getElementById('cardVehOilBar');

      if (kmRemaining <= 0) {
        oilRemEl.className = 'text-right text-[10px] font-black text-rose-400 animate-pulse';
        oilRemEl.innerText = `⚠️ Yağ Bakımı Geldi! (${Math.abs(kmRemaining).toLocaleString('tr-TR')} km geçti)`;
        oilBarEl.style.width = '100%';
        oilBarEl.className = 'bg-rose-500 h-full rounded-full';
      } else {
        oilRemEl.className = kmRemaining < 2000 ? 'text-right text-[10px] font-bold text-amber-400' : 'text-right text-[10px] font-bold text-emerald-400';
        oilRemEl.innerText = `${kmRemaining.toLocaleString('tr-TR')} km kaldı`;
        const progress = Math.min(100, Math.max(5, Math.round(((10000 - kmRemaining) / 10000) * 100)));
        oilBarEl.style.width = `${progress}%`;
        oilBarEl.className = 'bg-gradient-to-r from-emerald-500 to-amber-500 h-full rounded-full transition-all duration-500';
      }

      setupCountdownBadge('cardVehInspCountdown', 'cardVehInspDate', v.inspection_date);
      setupCountdownBadge('cardVehInsurCountdown', 'cardVehInsurDate', v.insurance_date);
      setupCountdownBadge('cardVehKaskoCountdown', 'cardVehKaskoDate', v.kasko_date);

      renderVehicleLogs(v.logs || []);
    }

    function setupCountdownBadge(countdownId, dateId, dateStr) {
      const cdEl = document.getElementById(countdownId);
      const dEl = document.getElementById(dateId);
      if (!dateStr) {
        cdEl.innerText = 'Belirtilmedi';
        dEl.innerText = '--';
        return;
      }
      dEl.innerText = dateStr;
      const diff = calcDaysDiff(dateStr);
      if (diff === null) return;

      if (diff < 0) {
        cdEl.className = 'text-xs font-black text-rose-400 animate-pulse';
        cdEl.innerText = `SÜRESİ DOLDU!`;
      } else if (diff === 0) {
        cdEl.className = 'text-xs font-black text-rose-400';
        cdEl.innerText = `BUGÜN SON GÜN!`;
      } else if (diff <= 30) {
        cdEl.className = 'text-xs font-bold text-amber-400';
        cdEl.innerText = `${diff} gün kaldı`;
      } else {
        cdEl.className = 'text-xs font-bold text-white';
        cdEl.innerText = `${diff} gün kaldı`;
      }
    }

    function renderVehicleLogs(logs) {
      const container = document.getElementById('vehicleLogListContainer');
      if (!logs || logs.length === 0) {
        container.innerHTML = `<div class="text-center py-6 text-slate-500 text-xs">Henüz servis / bakım kaydı girilmedi.</div>`;
        return;
      }

      container.innerHTML = logs.map(l => `
        <div class="glass rounded-2xl p-3 border border-slate-800 space-y-1">
          <div class="flex items-center justify-between">
            <h5 class="text-xs font-bold text-white">${escapeHtml(l.title)}</h5>
            <button onclick="deleteVehicleLog('${l.id}')" class="text-slate-500 hover:text-rose-400 p-1 active:scale-90 transition">
              <i class="fa-regular fa-trash-can text-xs"></i>
            </button>
          </div>
          <div class="flex items-center gap-3 text-[10px] text-slate-400 font-mono">
            <span>📅 ${l.date || ''}</span>
            ${l.km ? `<span>🚗 ${parseInt(l.km).toLocaleString('tr-TR')} km</span>` : ''}
            ${l.cost ? `<span class="text-emerald-400 font-bold">${formatMoney(l.cost)}</span>` : ''}
          </div>
          ${l.notes ? `<p class="text-[11px] text-slate-400 mt-1">${escapeHtml(l.notes)}</p>` : ''}
        </div>
      `).join('');
    }

    function openEditVehicleModal() {
      const v = allVehicles || {};
      document.getElementById('vehPlate').value = v.plate || '34ABC123';
      document.getElementById('vehBrand').value = v.brand || 'Örnek Araç';
      document.getElementById('vehCurrentKm').value = v.current_km || 94500;
      document.getElementById('vehNextOilKm').value = v.next_oil_km || 105000;
      document.getElementById('vehInspectionDate').value = v.inspection_date || '';
      document.getElementById('vehInsuranceDate').value = v.insurance_date || '';
      document.getElementById('vehKaskoDate').value = v.kasko_date || '';
      document.getElementById('vehNotes').value = v.notes || '';
      document.getElementById('vehicleModal').classList.remove('hidden');
    }

    function closeVehicleModal() {
      document.getElementById('vehicleModal').classList.add('hidden');
    }

    async function saveVehicleDetails(e) {
      e.preventDefault();
      const payload = {
        action: 'update_vehicle',
        plate: document.getElementById('vehPlate').value.trim(),
        brand: document.getElementById('vehBrand').value.trim(),
        current_km: parseInt(document.getElementById('vehCurrentKm').value, 10) || 0,
        next_oil_km: parseInt(document.getElementById('vehNextOilKm').value, 10) || 0,
        inspection_date: document.getElementById('vehInspectionDate').value,
        insurance_date: document.getElementById('vehInsuranceDate').value,
        kasko_date: document.getElementById('vehKaskoDate').value,
        notes: document.getElementById('vehNotes').value.trim()
      };

      try {
        const res = await fetch('api.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Arilar-PIN': currentPin },
          body: JSON.stringify(payload)
        });
        const d = await res.json();
        if (d.success) {
          allVehicles = d.vehicles;
          closeVehicleModal();
          renderVehicle();
          showToast('Araç bilgileri güncellendi 🚗');
        }
      } catch (err) {}
    }

    function openVehicleLogModal() {
      document.getElementById('vlogDate').value = new Date().toISOString().split('T')[0];
      document.getElementById('vlogKm').value = allVehicles.current_km || '';
      document.getElementById('vehicleLogModal').classList.remove('hidden');
      document.getElementById('vlogTitle').focus();
    }

    function closeVehicleLogModal() {
      document.getElementById('vehicleLogModal').classList.add('hidden');
      document.getElementById('vlogTitle').value = '';
      document.getElementById('vlogCost').value = '';
      document.getElementById('vlogNotes').value = '';
    }

    async function saveVehicleLog(e) {
      e.preventDefault();
      const title = document.getElementById('vlogTitle').value.trim();
      const cost = parseFloat(document.getElementById('vlogCost').value) || 0;
      const km = parseInt(document.getElementById('vlogKm').value, 10) || 0;
      const date = document.getElementById('vlogDate').value;
      const notes = document.getElementById('vlogNotes').value.trim();

      try {
        const res = await fetch('api.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Arilar-PIN': currentPin },
          body: JSON.stringify({ action: 'add_vehicle_log', title, cost, km, date, notes })
        });
        const d = await res.json();
        if (d.success) {
          allVehicles = d.vehicles;
          closeVehicleLogModal();
          renderVehicle();
          showToast('Servis kaydı eklendi 🔧');
        }
      } catch (err) {}
    }

    async function deleteVehicleLog(id) {
      if (!confirm('Bu bakım kaydını silmek istiyor musunuz?')) return;
      try {
        const res = await fetch('api.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Arilar-PIN': currentPin },
          body: JSON.stringify({ action: 'delete_vehicle_log', id })
        });
        const d = await res.json();
        if (d.success) {
          allVehicles = d.vehicles;
          renderVehicle();
          showToast('Servis kaydı silindi');
        }
      } catch (err) {}
    }

    // --- GARANTİ & CİHAZ TAKİBİ FONKSİYONLARI ---
    function renderWarranties() {
      const container = document.getElementById('warrantiesListContainer');
      document.getElementById('countWarranties').innerText = allWarranties.length;

      if (allWarranties.length === 0) {
        container.innerHTML = `<div class="text-center py-10 text-slate-500 text-xs">Kayıtlı garanti veya fiş bulunmuyor.</div>`;
        return;
      }

      container.innerHTML = allWarranties.map(w => {
        const pDate = new Date(w.purchase_date);
        const expDate = new Date(pDate);
        expDate.setMonth(expDate.getMonth() + parseInt(w.warranty_months, 10));
        const expDateStr = expDate.toISOString().split('T')[0];

        const daysLeft = calcDaysDiff(expDateStr);
        let statusBadge = '';
        if (daysLeft < 0) {
          statusBadge = `<span class="text-[10px] px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-400 border border-rose-500/30 font-semibold">Garantisi Bitti</span>`;
        } else if (daysLeft <= 60) {
          statusBadge = `<span class="text-[10px] px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-400 border border-amber-500/30 font-semibold">${daysLeft} gün kaldı</span>`;
        } else {
          const monthsLeft = Math.floor(daysLeft / 30.5);
          statusBadge = `<span class="text-[10px] px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-semibold">${monthsLeft} ay kaldı</span>`;
        }

        const photoBtn = w.photo_url ? `
          <button onclick="openPhotoViewer('${w.photo_url}', '${escapeHtml(w.title)}')" class="px-2.5 py-1 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-400 border border-amber-500/30 text-xs font-semibold flex items-center gap-1.5 active:scale-95 transition" title="Fişi / Faturayı Görüntüle">
            <i class="fa-solid fa-receipt"></i> Fatura
          </button>
        ` : '';

        return `
          <div class="glass rounded-2xl p-3.5 border border-slate-800 space-y-2">
            <div class="flex items-start justify-between gap-2">
              <div>
                <h4 class="text-sm font-bold text-white leading-snug">${escapeHtml(w.title)}</h4>
                <div class="flex items-center gap-2 mt-1 flex-wrap text-[11px] text-slate-400">
                  ${w.vendor ? `<span class="text-amber-400/90 font-medium"><i class="fa-solid fa-store text-[10px]"></i> ${escapeHtml(w.vendor)}</span>` : ''}
                  <span>Alış: ${w.purchase_date} (${w.warranty_months} ay)</span>
                </div>
              </div>
              <div class="flex items-center gap-1.5">
                ${photoBtn}
                <button onclick="deleteWarranty('${w.id}')" class="text-slate-500 hover:text-rose-400 p-1.5 active:scale-90 transition" title="Sil">
                  <i class="fa-regular fa-trash-can text-xs"></i>
                </button>
              </div>
            </div>

            <div class="flex items-center justify-between pt-1 border-t border-slate-800/80 text-[11px]">
              <div class="flex items-center gap-1.5">
                <span class="text-slate-500">Bitiş: ${expDateStr}</span>
                ${statusBadge}
              </div>
              ${w.notes ? `<span class="text-slate-400 truncate max-w-[150px]" title="${escapeHtml(w.notes)}">📌 ${escapeHtml(w.notes)}</span>` : ''}
            </div>
          </div>
        `;
      }).join('');
    }

    function openWarrantyModal() {
      clearWarrantyPhoto();
      document.getElementById('warPurchaseDate').value = new Date().toISOString().split('T')[0];
      document.getElementById('warrantyModal').classList.remove('hidden');
      document.getElementById('warTitle').focus();
    }

    function closeWarrantyModal() {
      document.getElementById('warrantyModal').classList.add('hidden');
      document.getElementById('warTitle').value = '';
      document.getElementById('warVendor').value = '';
      document.getElementById('warNotes').value = '';
      clearWarrantyPhoto();
    }

    function handleWarrantyPhotoSelect(e) {
      const file = e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (re) => {
        const img = new Image();
        img.onload = () => {
          const maxDim = 1280;
          let w = img.width;
          let h = img.height;
          if (w > maxDim || h > maxDim) {
            if (w > h) {
              h = Math.round((h * maxDim) / w);
              w = maxDim;
            } else {
              w = Math.round((w * maxDim) / h);
              h = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          
          currentWarrantyPhotoBase64 = canvas.toDataURL('image/webp', 0.82);
          if (!currentWarrantyPhotoBase64.startsWith('data:image/webp')) {
            currentWarrantyPhotoBase64 = canvas.toDataURL('image/jpeg', 0.82);
          }

          document.getElementById('warPhotoPreview').src = currentWarrantyPhotoBase64;
          document.getElementById('warPhotoPreviewContainer').classList.remove('hidden');
          document.getElementById('warPhotoClearBtn').classList.remove('hidden');
          document.getElementById('warPhotoLabel').innerText = 'Fotoğraf Seçildi ✓';
        };
        img.src = re.target.result;
      };
      reader.readAsDataURL(file);
    }

    function clearWarrantyPhoto() {
      currentWarrantyPhotoBase64 = null;
      const input = document.getElementById('warPhotoInput');
      if (input) input.value = '';
      const preview = document.getElementById('warPhotoPreview');
      if (preview) preview.src = '';
      const container = document.getElementById('warPhotoPreviewContainer');
      if (container) container.classList.add('hidden');
      const clearBtn = document.getElementById('warPhotoClearBtn');
      if (clearBtn) clearBtn.classList.add('hidden');
      const label = document.getElementById('warPhotoLabel');
      if (label) label.innerText = 'Fotoğraf Çek / Seç';
    }

    async function saveWarranty(e) {
      e.preventDefault();
      const submitBtn = document.getElementById('warSubmitBtn');
      const originalText = submitBtn.innerText;
      submitBtn.disabled = true;
      submitBtn.innerText = 'Kaydediliyor...';

      const title = document.getElementById('warTitle').value.trim();
      const vendor = document.getElementById('warVendor').value.trim();
      const purchase_date = document.getElementById('warPurchaseDate').value;
      const warranty_months = parseInt(document.getElementById('warMonths').value, 10) || 24;
      const notes = document.getElementById('warNotes').value.trim();

      let photo_url = '';

      try {
        if (currentWarrantyPhotoBase64) {
          submitBtn.innerText = 'Fotoğraf Yükleniyor...';
          const upRes = await fetch('api.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Arilar-PIN': currentPin },
            body: JSON.stringify({ action: 'upload_image', image_data: currentWarrantyPhotoBase64 })
          });
          const upData = await upRes.json();
          if (upData.success && upData.url) {
            photo_url = upData.url;
          }
        }

        submitBtn.innerText = 'Kaydediliyor...';
        const res = await fetch('api.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Arilar-PIN': currentPin },
          body: JSON.stringify({ action: 'add_warranty', title, vendor, purchase_date, warranty_months, notes, photo_url })
        });
        const d = await res.json();
        if (d.success) {
          allWarranties = d.warranties;
          closeWarrantyModal();
          renderWarranties();
          showToast('Cihaz garantisi kaydedildi 📄');
        } else {
          showToast(d.message || 'Hata oluştu');
        }
      } catch (err) {
        showToast('Bağlantı hatası');
      } finally {
        submitBtn.disabled = false;
        submitBtn.innerText = originalText;
      }
    }

    async function deleteWarranty(id) {
      if (!confirm('Bu garanti kaydını silmek istiyor musunuz?')) return;
      try {
        const res = await fetch('api.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Arilar-PIN': currentPin },
          body: JSON.stringify({ action: 'delete_warranty', id })
        });
        const d = await res.json();
        if (d.success) {
          allWarranties = d.warranties;
          renderWarranties();
          showToast('Garanti kaydı silindi');
        }
      } catch (err) {}
    }

    function openPhotoViewer(imgUrl, title) {
      document.getElementById('photoViewerImg').src = imgUrl;
      document.getElementById('photoViewerTitle').innerText = title || 'Fatura & Fiş';
      document.getElementById('photoViewerDownloadBtn').href = imgUrl;
      document.getElementById('photoViewerModal').classList.remove('hidden');
    }

    function closePhotoViewer() {
      document.getElementById('photoViewerModal').classList.add('hidden');
    }

    // --- BİZİM AŞK KÖŞEMİZ (LOVE PING-PONG) FONKSİYONLARI ---
    function spawnHearts() {
      const emojis = ['❤️', '💖', '💕', '🥰', '✨', '💘', '💞'];
      for (let i = 0; i < 24; i++) {
        setTimeout(() => {
          const h = document.createElement('div');
          h.innerText = emojis[Math.floor(Math.random() * emojis.length)];
          h.style.position = 'fixed';
          h.style.left = (Math.random() * 80 + 10) + 'vw';
          h.style.bottom = '80px';
          h.style.fontSize = (Math.random() * 18 + 22) + 'px';
          h.style.zIndex = '9999';
          h.style.pointerEvents = 'none';
          h.style.transition = 'all 1.6s cubic-bezier(0.2, 0.8, 0.2, 1)';
          h.style.transform = 'translateY(0) scale(0.5)';
          h.style.opacity = '1';
          document.body.appendChild(h);

          requestAnimationFrame(() => {
            const dx = (Math.random() - 0.5) * 120;
            const dy = -(Math.random() * 300 + 260);
            h.style.transform = `translate(${dx}px, ${dy}px) scale(1.35) rotate(${(Math.random() - 0.5) * 40}deg)`;
            h.style.opacity = '0';
          });

          setTimeout(() => h.remove(), 1700);
        }, i * 35);
      }
    }

    async function sendLove() {
      triggerHaptic('love');
      spawnHearts();
      const btn = document.getElementById('btnSendLove');
      if (btn) btn.disabled = true;

      try {
        const res = await fetch('api.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Arilar-PIN': currentPin },
          body: JSON.stringify({ action: 'send_love' })
        });
        const d = await res.json();
        if (d.success) {
          allLove = d.love;
          renderLove();
          checkLoveBanner();
          showToast('Aşkumu çok severim bildirimi fırlatıldı! 🥰');
        } else {
          showToast(d.message || 'Bir sorun oluştu');
          if (btn) btn.disabled = false;
        }
      } catch (e) {
        showToast('Bağlantı hatası');
        if (btn) btn.disabled = false;
      }
    }

    let isLoveBannerDismissed = false;
    function dismissLoveBanner() {
      isLoveBannerDismissed = true;
      const banner = document.getElementById('loveSlideUpBanner');
      if (banner) {
        banner.classList.remove('translate-y-0', 'opacity-100', 'pointer-events-auto');
        banner.classList.add('-translate-y-64', 'opacity-0', 'pointer-events-none');
      }
    }

    async function respondLove(emoji = '💖', message = 'Aşkuma aşuğum! 💕') {
      triggerHaptic('love');
      spawnHearts();
      const pin = currentPin || (currentUser && currentUser.pin) || localStorage.getItem('arilar_pin') || '';
      const token = localStorage.getItem('arilar_token');
      const headers = { 'Content-Type': 'application/json' };
      if (pin) headers['X-Arilar-PIN'] = pin;
      if (token) headers['Authorization'] = `Bearer ${token}`;

      try {
        const res = await fetch('api.php', {
          method: 'POST',
          headers: headers,
          body: JSON.stringify({ action: 'respond_love', emoji, message })
        });
        const d = await res.json();
        if (d.success) {
          allLove = d.love;
          isLoveBannerDismissed = true;
          renderLove();
          checkLoveBanner();
          showToast(`${emoji} ${message}`);
        } else {
          showToast(d.message || 'Bir sorun oluştu');
        }
      } catch (e) {
        showToast('Bağlantı hatası');
      }
    }

    function renderLove() {
      const card = document.getElementById('lovePingCard');
      if (!card) return;

      const isPending = allLove && allLove.status === 'pending';
      const isSender = isPending && allLove.sender_id === (currentUser ? currentUser.id : null);
      const isReceiver = isPending && !isSender;
      const partnerName = (currentUser && currentUser.name === 'Deniz') ? 'Ece' : 'Deniz';

      let content = '';

      if (isReceiver) {
        const sender = allLove.sender_name || partnerName;
        content = `
          <div class="flex items-center justify-between">
            <span class="text-xs font-bold text-rose-300 flex items-center gap-2">
              <i class="fa-solid fa-heart-pulse text-rose-400 animate-pulse text-sm"></i> Gelen Aşk Bildirimi!
            </span>
            <span class="text-[10px] font-mono text-slate-400">${allLove.sent_at || ''}</span>
          </div>

          <div class="p-4 rounded-2xl bg-gradient-to-r from-rose-500/20 to-pink-500/20 border border-rose-500/30 text-center space-y-3">
            <div class="text-xs font-bold text-white">
              ${escapeHtml(sender)} sana aşkını gönderdi! 🥰
              <div class="text-[11px] text-rose-200/90 font-medium mt-0.5">"Aşkumu çok severim!"</div>
            </div>
            <div class="text-[11px] text-rose-300 font-semibold pt-1">İfade seçerek yanıtla:</div>
            <div class="grid grid-cols-2 gap-2">
              <button onclick="respondLove('💖', 'Aşkuma aşuğum! 💕')" class="py-2.5 px-3 rounded-xl bg-gradient-to-r from-pink-500 to-rose-600 hover:from-pink-400 hover:to-rose-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-md shadow-pink-500/30 active:scale-95 transition">
                <span>💖 Aşuğum!</span>
              </button>
              <button onclick="respondLove('🥰', 'Ben de seni çok seviyorum! ✨')" class="py-2.5 px-3 rounded-xl bg-rose-500/25 hover:bg-rose-500/40 border border-rose-500/40 text-rose-200 font-bold text-xs flex items-center justify-center gap-1.5 active:scale-95 transition">
                <span>🥰 Çok Seviyorum</span>
              </button>
              <button onclick="respondLove('💋', 'Kocaman öptüm aşkumu! 💋')" class="py-2.5 px-3 rounded-xl bg-pink-500/25 hover:bg-pink-500/40 border border-pink-500/40 text-pink-200 font-bold text-xs flex items-center justify-center gap-1.5 active:scale-95 transition">
                <span>💋 Kocaman Öptüm</span>
              </button>
              <button onclick="respondLove('🍯', 'Sen benim tatlımsın! 🍯')" class="py-2.5 px-3 rounded-xl bg-amber-500/25 hover:bg-amber-500/40 border border-amber-500/40 text-amber-200 font-bold text-xs flex items-center justify-center gap-1.5 active:scale-95 transition">
                <span>🍯 Tatlımsın</span>
              </button>
            </div>
          </div>
        `;
      } else if (isSender) {
        content = `
          <div class="flex items-center justify-between">
            <span class="text-xs font-bold text-rose-300 flex items-center gap-2">
              <i class="fa-solid fa-heart text-rose-400 text-sm"></i> Aşk Pinglemesi
            </span>
            <span class="text-[10px] font-mono text-slate-400">${allLove.sent_at || ''}</span>
          </div>

          <div class="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-center space-y-2">
            <div class="w-10 h-10 mx-auto rounded-full bg-rose-500/20 flex items-center justify-center text-rose-400 animate-pulse text-lg">
              <i class="fa-solid fa-hourglass-half"></i>
            </div>
            <div class="text-xs font-bold text-rose-200">Aşkuna sevgini gönderdin 🥰</div>
            <p class="text-[11px] text-slate-300">${escapeHtml(partnerName)}'in telefonuna bildirim gitti. Cevap bekleniyor... 💕</p>
          </div>
        `;
      } else {
        content = `
          <div class="flex items-center justify-between">
            <span class="text-xs font-bold text-rose-300 flex items-center gap-2">
              <i class="fa-solid fa-heart text-rose-400 text-sm animate-pulse"></i> Bizim Aşk Köşemiz
            </span>
            <span class="text-[10px] text-slate-400 font-medium">Ping-Pong</span>
          </div>

          <button onclick="sendLove()" id="btnSendLove" class="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-rose-500 via-pink-500 to-rose-600 hover:from-rose-400 hover:to-pink-500 text-white font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-rose-500/30 active:scale-95 transition">
            <i class="fa-solid fa-heart text-base animate-pulse"></i> 🥰 Aşkumu Çok Severim!
          </button>
        `;
      }

      if (allLove && allLove.last_response && allLove.last_response.responded_at) {
        const lr = allLove.last_response;
        const respEmoji = lr.emoji || '💖';
        const respMsg = lr.message || 'Aşkuma aşuğum!';
        content += `
          <div class="text-center pt-1 border-t border-rose-500/15 text-[10px] text-slate-400">
            ${respEmoji} Son Yanıt: <span class="text-rose-300 font-semibold">${escapeHtml(lr.from_name)}</span>, <span class="text-rose-300 font-semibold">${escapeHtml(lr.to_name)}</span>'a <span class="text-white font-semibold">"${escapeHtml(respMsg)}"</span> dedi! (${lr.responded_at.split(' ')[1] || lr.responded_at})
          </div>
        `;
      }

      card.innerHTML = content;
    }

    function checkLoveBanner() {
      const banner = document.getElementById('loveSlideUpBanner');
      if (!banner) return;
      const isPending = allLove && allLove.status === 'pending';
      const isReceiver = isPending && allLove.sender_id !== (currentUser ? currentUser.id : null);

      if (isReceiver && !isLoveBannerDismissed) {
        const titleEl = document.getElementById('loveBannerTitle');
        if (titleEl) titleEl.innerText = `${allLove.sender_name || 'Eşin'} sana aşkını gönderdi!`;
        banner.classList.remove('-translate-y-64', 'opacity-0', 'pointer-events-none');
        banner.classList.add('translate-y-0', 'opacity-100', 'pointer-events-auto');
      } else {
        banner.classList.add('-translate-y-64', 'opacity-0', 'pointer-events-none');
        banner.classList.remove('translate-y-0', 'opacity-100', 'pointer-events-auto');
        if (!isPending) isLoveBannerDismissed = false;
      }
    }

    // --- BİRLİKTE FİLM LİSTESİ (TMDB + LETTERBOXD) FONKSİYONLARI ---
    async function searchMoviesTMDB(query) {
      if (!query || query.trim().length < 2) {
        const container = document.getElementById('movieSearchResults');
        if (container) container.classList.add('hidden');
        return;
      }
      try {
        const headers = {};
        if (currentSessionToken) headers['Authorization'] = 'Bearer ' + currentSessionToken;
        if (currentPin) headers['X-Arilar-PIN'] = currentPin;
        const url = `api.php?action=tmdb_search&query=${encodeURIComponent(query.trim())}`;
        const res = await fetch(url, { headers });
        const data = await res.json();
        const container = document.getElementById('movieSearchResults');
        if (!container) return;
        if (data.configured === false) {
          container.innerHTML = `<div class="p-3 text-center text-slate-400 text-xs">TMDB arama için sunucuda ARILAR_TMDB_API_KEY tanımlayın (veya manuel film ekleyin).</div>`;
          container.classList.remove('hidden');
          return;
        }
        const results = (data.results || []).slice(0, 6);
        if (results.length === 0) {
          container.innerHTML = `<div class="p-3 text-center text-slate-400 text-xs">Film bulunamadı.</div>`;
          container.classList.remove('hidden');
          return;
        }
        container.innerHTML = results.map(m => {
          const poster = m.poster_path ? `https://image.tmdb.org/t/p/w200${m.poster_path}` : '';
          const year = m.release_date ? m.release_date.split('-')[0] : '';
          const vote = m.vote_average ? m.vote_average.toFixed(1) : '-';
          const titleEsc = escapeHtml(m.title);
          const origTitleEsc = (m.original_title && m.original_title !== m.title) ? escapeHtml(m.original_title) : '';
          const safeMovie = JSON.stringify({
            tmdb_id: m.id,
            title: m.title,
            original_title: m.original_title || m.title,
            year: year,
            poster: poster,
            rating: vote,
            overview: m.overview || ''
          }).replace(/"/g, '&quot;');

          return `
            <div onclick="addMovieFromTMDB(${safeMovie})" class="p-2.5 flex items-center gap-3 hover:bg-slate-800/80 cursor-pointer active:scale-[0.99] transition">
              ${poster ? `<img src="${poster}" loading="lazy" decoding="async" class="w-10 h-14 rounded-lg object-cover shrink-0">` : `<div class="w-10 h-14 rounded-lg bg-slate-800 flex items-center justify-center text-slate-600 text-xs shrink-0"><i class="fa-solid fa-film"></i></div>`}
              <div class="min-w-0 flex-1">
                <div class="text-xs font-bold text-white truncate">
                  ${titleEsc}
                  ${origTitleEsc ? `<span class="text-[10px] font-normal text-slate-400 ml-1">(${origTitleEsc})</span>` : ''}
                </div>
                <div class="flex items-center gap-2 text-[10px] text-slate-400 mt-0.5">
                  ${year ? `<span>📅 ${year}</span>` : ''}
                  <span class="text-amber-400 font-bold">⭐ ${vote}</span>
                </div>
              </div>
              <button class="px-2.5 py-1 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/30 text-[11px] font-bold shrink-0">
                + Ekle
              </button>
            </div>
          `;
        }).join('');
        container.classList.remove('hidden');
      } catch (err) {
        console.error('TMDB search err:', err);
      }
    }

    function clearMovieSearch() {
      const input = document.getElementById('movieSearchInput');
      if (input) input.value = '';
      const container = document.getElementById('movieSearchResults');
      if (container) container.classList.add('hidden');
      const clearBtn = document.getElementById('movieSearchClear');
      if (clearBtn) clearBtn.classList.add('hidden');
    }

    async function addMovieFromTMDB(m) {
      clearMovieSearch();
      try {
        const res = await fetch('api.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Arilar-PIN': currentPin },
          body: JSON.stringify({
            action: 'add_movie',
            tmdb_id: m.tmdb_id,
            title: m.title,
            original_title: m.original_title,
            year: m.year,
            poster: m.poster,
            rating: m.rating,
            overview: m.overview
          })
        });
        const d = await res.json();
        if (d.success) {
          allMovies = d.movies;
          renderMovies();
          showToast(`"${m.title}" listeye eklendi 🎬`);
        } else {
          showToast(d.message || 'Hata oluştu');
        }
      } catch (err) {
        showToast('Bağlantı hatası');
      }
    }

    async function apiPost(payload) {
      const res = await fetch('api.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Arilar-PIN': currentPin },
        body: JSON.stringify(payload)
      });
      return await res.json();
    }

    async function toggleMovie(id) {
      try {
        const movieBefore = allMovies.find(m => m.id === id);
        const wasWatched = movieBefore ? (!!movieBefore.watched || (movieBefore.ratings && (movieBefore.ratings.member1 !== null || movieBefore.ratings.member2 !== null))) : false;

        if (wasWatched) {
          if (!confirm('Bu filmi izlenenler arşivinden çıkarıp izleme listesine geri taşımak istiyor musunuz?')) {
            return;
          }
        }

        const res = await fetch('api.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Arilar-PIN': currentPin },
          body: JSON.stringify({ action: 'toggle_movie', id })
        });
        const d = await res.json();
        if (d.success) {
          allMovies = d.movies;
          renderMovies();
          if (!wasWatched) {
            showToast('Harika! Birlikte izlenenlere taşındı 🍿');
            triggerHaptic('medium');
            openRatingModal(id, currentUser ? currentUser.id : 'member1');
          } else {
            showToast('Film tekrar izleme listesine alındı');
            triggerHaptic('light');
          }
        }
      } catch (err) {
        showToast('Bağlantı hatası');
      }
    }

    async function deleteMovie(id) {
      if (!confirm('Bu filmi kaldırmak istiyor musunuz?')) return;
      try {
        const res = await fetch('api.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Arilar-PIN': currentPin },
          body: JSON.stringify({ action: 'delete_movie', id })
        });
        const d = await res.json();
        if (d.success) {
          allMovies = d.movies;
          renderMovies();
          showToast('Film kaldırıldı');
        }
      } catch (err) {}
    }

    function scrollToWatchedMovies() {
      const el = document.getElementById('watchedMoviesCard');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    let watchedSort = 'date'; // 'date' | 'rating'
    function setWatchedSort(s) {
      watchedSort = s;
      const btnDate = document.getElementById('btn-sort-watched-date');
      const btnRating = document.getElementById('btn-sort-watched-rating');
      const activeCls = 'px-2.5 py-1 rounded-lg font-bold bg-amber-500/25 text-amber-300 border border-amber-500/30 transition';
      const inactiveCls = 'px-2.5 py-1 rounded-lg font-medium text-slate-400 hover:text-white transition';
      if (btnDate) btnDate.className = (s === 'date') ? activeCls : inactiveCls;
      if (btnRating) btnRating.className = (s === 'rating') ? activeCls : inactiveCls;
      renderMovies();
    }

    // --- FİLM PUANLAMA MODALI İŞLEMLERİ ---
    let currentRatingMovieId = null;
    let currentRatingUserId = 'member1';
    let selectedMovieRatingScore = null;

    const RATING_DEFINITIONS = [
      { score: 1, emoji: '💀', label: '1 - Berbat' },
      { score: 2, emoji: '🥱', label: '2 - Çok Kötü' },
      { score: 3, emoji: '👎', label: '3 - Zayıf' },
      { score: 4, emoji: '😐', label: '4 - İdare Eder' },
      { score: 5, emoji: '🍿', label: '5 - Ortalama' },
      { score: 6, emoji: '🙂', label: '6 - Fena Değil' },
      { score: 7, emoji: '👍', label: '7 - İyi' },
      { score: 8, emoji: '😊', label: '8 - Çok İyi' },
      { score: 9, emoji: '🤩', label: '9 - Harika!' },
      { score: 10, emoji: '🏆', label: '10 - Başyapıt!' }
    ];

    function openRatingModal(movieId, preferredUser) {
      const movie = allMovies.find(m => m.id === movieId);
      if (!movie) return;

      currentRatingMovieId = movieId;
      currentRatingUserId = preferredUser || (currentUser && currentUser.id === 'member2' ? 'member2' : 'member1');

      const modal = document.getElementById('movieRatingModal');
      const titleEl = document.getElementById('movieRatingModalTitle');
      const yearEl = document.getElementById('movieRatingModalYear');
      const posterEl = document.getElementById('movieRatingModalPoster');
      const idInput = document.getElementById('movieRatingModalId');

      if (idInput) idInput.value = movieId;
      if (titleEl) titleEl.textContent = movie.title || 'Film';
      if (yearEl) yearEl.textContent = (movie.year ? `${movie.year} • ` : '') + 'Sinema Kulübümüz';
      if (posterEl) {
        if (movie.poster) {
          posterEl.innerHTML = `<img src="${movie.poster}" class="w-full h-full object-cover">`;
        } else {
          posterEl.innerHTML = `<i class="fa-solid fa-film text-slate-500"></i>`;
        }
      }

      selectMovieRatingUser(currentRatingUserId);
      if (modal) modal.classList.remove('hidden');
      triggerHaptic('light');
    }

    function closeMovieRatingModal(e) {
      if (e && e.target && e.target.id !== 'movieRatingModal' && !e.target.closest('button[onclick="closeMovieRatingModal()"]')) return;
      const modal = document.getElementById('movieRatingModal');
      if (modal) modal.classList.add('hidden');
      currentRatingMovieId = null;
      selectedMovieRatingScore = null;
    }

    function selectMovieRatingUser(user) {
      currentRatingUserId = user;
      const btnMember1 = document.getElementById('btnMovieRatingMember1');
      const btnMember2 = document.getElementById('btnMovieRatingMember2');
      const userIdInput = document.getElementById('movieRatingUserId');
      if (userIdInput) userIdInput.value = user;

      if (btnMember1) {
        btnMember1.className = (user === 'member1')
          ? 'py-2.5 rounded-xl border border-blue-500/50 bg-blue-500/25 text-blue-300 font-bold text-xs flex items-center justify-center gap-1.5 shadow transition'
          : 'py-2.5 rounded-xl border border-slate-800 bg-slate-900/80 text-slate-400 font-medium text-xs flex items-center justify-center gap-1.5 transition';
      }
      if (btnMember2) {
        btnMember2.className = (user === 'member2')
          ? 'py-2.5 rounded-xl border border-rose-500/50 bg-rose-500/25 text-rose-300 font-bold text-xs flex items-center justify-center gap-1.5 shadow transition'
          : 'py-2.5 rounded-xl border border-slate-800 bg-slate-900/80 text-slate-400 font-medium text-xs flex items-center justify-center gap-1.5 transition';
      }

      const movie = allMovies.find(m => m.id === currentRatingMovieId);
      const member1Score = (movie && movie.ratings && movie.ratings.member1 !== null && movie.ratings.member1 !== undefined) ? movie.ratings.member1 : null;
      const member2Score = (movie && movie.ratings && movie.ratings.member2 !== null && movie.ratings.member2 !== undefined) ? movie.ratings.member2 : null;

      const bBadge = document.getElementById('badgeCurrentMember1Score');
      const eBadge = document.getElementById('badgeCurrentMember2Score');
      if (bBadge) bBadge.textContent = member1Score ? `(⭐${member1Score})` : '';
      if (eBadge) eBadge.textContent = member2Score ? `(⭐${member2Score})` : '';

      const currentScore = (user === 'member1') ? member1Score : member2Score;
      selectedMovieRatingScore = currentScore;
      renderRatingGrid(currentScore);
    }

    function renderRatingGrid(activeScore) {
      const grid = document.getElementById('movieRatingGrid');
      const textEl = document.getElementById('selectedRatingText');
      if (!grid) return;

      if (activeScore) {
        const def = RATING_DEFINITIONS.find(d => d.score === Math.round(activeScore));
        if (textEl) textEl.textContent = def ? `${def.emoji} ${def.label}` : `⭐ ${activeScore} / 10`;
      } else {
        if (textEl) textEl.textContent = 'Puan seçin';
      }

      grid.innerHTML = RATING_DEFINITIONS.map(item => {
        const isSelected = activeScore !== null && activeScore !== undefined && Math.round(activeScore) === item.score;
        return `
          <button type="button" onclick="selectMovieRatingScore(${item.score})" class="py-2.5 px-1 rounded-xl flex flex-col items-center justify-center gap-1 transition active:scale-95 ${
            isSelected 
              ? 'bg-amber-500 text-slate-950 font-black shadow-lg shadow-amber-500/30 scale-105 border border-amber-400' 
              : 'bg-slate-800/80 hover:bg-slate-700/80 text-slate-300 font-bold border border-slate-700/60'
          }">
            <span class="text-sm leading-none">${item.score}</span>
            <span class="text-[10px] leading-none opacity-80">${item.emoji}</span>
          </button>
        `;
      }).join('');
    }

    function selectMovieRatingScore(score) {
      selectedMovieRatingScore = score;
      renderRatingGrid(score);
      triggerHaptic('light');
    }

    async function submitMovieRating() {
      if (!currentRatingMovieId) return;
      if (selectedMovieRatingScore === null || selectedMovieRatingScore === undefined) {
        showToast('Lütfen 1 ile 10 arasında bir puan seçin ⭐');
        return;
      }

      try {
        const res = await fetch('api.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Arilar-PIN': currentPin },
          body: JSON.stringify({
            action: 'rate_movie',
            id: currentRatingMovieId,
            user: currentRatingUserId,
            score: selectedMovieRatingScore
          })
        });
        const d = await res.json();
        if (d.success) {
          allMovies = d.movies;
          renderMovies();
          const rater = (currentRatingUserId === 'member1') ? 'Deniz' : 'Ece';
          showToast(`${rater} için ⭐ ${selectedMovieRatingScore}/10 kaydedildi! 🍿`);
          triggerHaptic('medium');
          closeMovieRatingModal();
        } else {
          showToast(d.message || 'Puan kaydedilemedi');
        }
      } catch (err) {
        showToast('Bağlantı hatası oluştu');
      }
    }

    async function clearMovieRating() {
      if (!currentRatingMovieId) return;
      try {
        const res = await fetch('api.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Arilar-PIN': currentPin },
          body: JSON.stringify({
            action: 'rate_movie',
            id: currentRatingMovieId,
            user: currentRatingUserId,
            score: null
          })
        });
        const d = await res.json();
        if (d.success) {
          allMovies = d.movies;
          renderMovies();
          showToast('Puan kaldırıldı');
          triggerHaptic('light');
          closeMovieRatingModal();
        }
      } catch (err) {
        showToast('Bağlantı hatası');
      }
    }

    let movieSortable = null;

    function initMovieSortable() {
      const container = document.getElementById('moviesListContainer');
      if (!container) return;

      if (movieSortable) {
        try { movieSortable.destroy(); } catch(e) {}
        movieSortable = null;
      }

      if (typeof Sortable === 'undefined') return;

      const items = container.querySelectorAll('[data-movie-id]');
      if (items.length <= 1) return;

      movieSortable = new Sortable(container, {
        animation: 200,
        handle: '.movie-drag-handle',
        ghostClass: 'opacity-30',
        chosenClass: 'scale-[1.02]',
        dragClass: 'shadow-2xl',
        delay: 60,
        delayOnTouchOnly: true,
        touchStartThreshold: 4,
        onStart: function() {
          isMovieDragging = true;
        },
        onEnd: async function(evt) {
          isMovieDragging = false;
          if (evt.oldIndex === evt.newIndex) return;

          const cardEls = container.querySelectorAll('[data-movie-id]');
          const orderedIds = Array.from(cardEls).map(el => el.getAttribute('data-movie-id'));

          // Ekranda anında 1, 2, 3... numaralarını güncelle
          cardEls.forEach((el, idx) => {
            const numEl = el.querySelector('.movie-order-num');
            if (numEl) numEl.textContent = (idx + 1);
          });

          // allMovies dizisini anlık olarak güncelle
          const watchlist = allMovies.filter(m => !m.watched);
          const watched = allMovies.filter(m => m.watched);
          const map = {};
          watchlist.forEach(m => { map[m.id] = m; });
          const reordered = [];
          orderedIds.forEach(id => {
            if (map[id]) reordered.push(map[id]);
          });
          allMovies = [...reordered, ...watched];

          // Sunucuya yeni sıralamayı kaydet
          try {
            const res = await apiPost({ action: 'reorder_movies', ordered_ids: orderedIds });
            if (res && res.movies) {
              allMovies = res.movies;
            }
          } catch(e) {
            console.error('Film sıralama hatası:', e);
          }
        }
      });
    }

    function renderMovies() {
      const watchlistContainer = document.getElementById('moviesListContainer');
      const watchedContainer = document.getElementById('watchedMoviesListContainer');
      const badgeWatchlist = document.getElementById('moviesCountBadge');
      const badgeWatched = document.getElementById('watchedCountBadge');
      const avgBadge = document.getElementById('watchedMoviesAvgBadge');
      const hintEl = document.getElementById('movieReorderHint');

      const isWatched = m => !!m.watched || (m.ratings && ((m.ratings.member1 !== null && m.ratings.member1 !== undefined) || (m.ratings.member2 !== null && m.ratings.member2 !== undefined)));
      const watchlist = allMovies.filter(m => !isWatched(m));
      const watched = allMovies.filter(m => isWatched(m));

      if (badgeWatchlist) badgeWatchlist.innerText = `${watchlist.length} İzlenecek`;
      if (badgeWatched) badgeWatched.innerText = `${watched.length} Film`;

      if (hintEl) {
        hintEl.style.display = (watchlist.length > 1) ? 'flex' : 'none';
      }

      // 1. İZLENECEK FİLMLER LİSTESİ
      if (watchlistContainer) {
        if (watchlist.length === 0) {
          watchlistContainer.innerHTML = `
            <div class="text-center py-8 text-slate-500 text-xs">
              Listeniz boş! Yukarıdan aratarak birlikte izlemek istediğiniz filmleri ekleyin 🎬
            </div>
          `;
        } else {
          watchlistContainer.innerHTML = watchlist.map((m, index) => {
            let tmdbId = m.tmdb_id;
            if (!tmdbId && (m.title === 'Dünyalı' || m.title === 'Dnyal' || (m.original_title && m.original_title.toLowerCase().includes('man from earth')))) {
              tmdbId = 13363;
            }
            let letterboxdUrl = tmdbId 
              ? `https://letterboxd.com/tmdb/${tmdbId}/` 
              : (m.original_title ? `https://letterboxd.com/search/${encodeURIComponent(m.original_title)}/` : `https://letterboxd.com/search/${encodeURIComponent(m.title)}/`);

            const posterImg = m.poster 
              ? `<img src="${m.poster}" loading="lazy" decoding="async" class="w-12 h-16 rounded-xl object-cover shrink-0 shadow-md">`
              : `<div class="w-12 h-16 rounded-xl bg-slate-800 flex items-center justify-center text-slate-500 text-xs shrink-0"><i class="fa-solid fa-film text-lg"></i></div>`;

            const origTitle = m.original_title && m.original_title.toLowerCase() !== m.title.toLowerCase() 
              ? (m.title === 'Dünyalı' ? 'The Man from Earth' : m.original_title)
              : (m.title === 'Dünyalı' ? 'The Man from Earth' : '');

            return `
              <div data-movie-id="${m.id}" class="glass rounded-2xl p-3 border border-slate-800 transition-all hover:border-slate-700 space-y-2.5">
                <div class="flex items-center justify-between gap-2.5 min-w-0">
                  <div class="flex items-center gap-2.5 min-w-0 flex-1">
                    <div class="movie-drag-handle flex flex-col items-center justify-center gap-0.5 cursor-grab active:cursor-grabbing text-slate-500 hover:text-amber-400 py-1 px-1 shrink-0 select-none touch-none" title="Sırayı değiştirmek için basılı tutup kaydırın">
                      <span class="movie-order-num w-6 h-6 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-400 font-black text-xs flex items-center justify-center shadow-sm">${index + 1}</span>
                      <i class="fa-solid fa-grip-vertical text-[10px] text-slate-600"></i>
                    </div>
                    ${posterImg}
                    <div class="min-w-0 flex-1">
                      <h5 class="text-xs font-bold text-white truncate">
                        ${escapeHtml(m.title)}
                        ${origTitle ? `<span class="text-[10px] font-normal text-slate-400 ml-1">(${escapeHtml(origTitle)})</span>` : ''}
                      </h5>
                      <div class="flex items-center gap-2 mt-1 text-[10px] text-slate-400">
                        ${m.year ? `<span>${m.year}</span>` : ''}
                        ${m.rating ? `<span class="text-amber-400 font-bold">⭐ ${m.rating}</span>` : ''}
                        <span class="text-slate-500">•</span>
                        <span class="truncate">${escapeHtml(m.added_by || '')}</span>
                      </div>
                    </div>
                  </div>
                  <button onclick="deleteMovie('${m.id}')" class="text-slate-500 hover:text-rose-400 p-2 rounded-xl transition shrink-0" title="Sil">
                    <i class="fa-regular fa-trash-can text-sm"></i>
                  </button>
                </div>

                <!-- Alt Aksiyon Barı -->
                <div class="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2">
                  <a href="${letterboxdUrl}" target="_blank" rel="noopener noreferrer" class="btn-letterboxd-safe" title="Letterboxd'da Aç">
                    <span class="w-2 h-2 rounded-full bg-[#00e054]"></span> Letterboxd <i class="fa-solid fa-arrow-up-right-from-square text-[9px] opacity-70"></i>
                  </a>
                  <button onclick="toggleMovie('${m.id}')" class="h-9 px-3.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 font-bold text-xs flex items-center gap-1.5 transition active:scale-95 shrink-0" title="Birlikte İzlendi Olarak İşaretle">
                    <i class="fa-solid fa-check text-xs"></i> <span>İzlendi</span>
                  </button>
                </div>
              </div>
            `;
          }).join('');
        }
      }

      // 2. İZLENEN FİLMLER LİSTESİ & ÇİFT PUANLARI
      if (watchedContainer) {
        let totalCoupleScore = 0;
        let ratedCount = 0;

        const watchedWithScores = watched.map(m => {
          const r = m.ratings || {};
          const b = (r.member1 !== null && r.member1 !== undefined) ? Number(r.member1) : null;
          const e = (r.member2 !== null && r.member2 !== undefined) ? Number(r.member2) : null;
          let coupleScore = null;
          if (b !== null && e !== null) {
            coupleScore = (b + e) / 2;
          } else if (b !== null) {
            coupleScore = b;
          } else if (e !== null) {
            coupleScore = e;
          }

          if (coupleScore !== null) {
            totalCoupleScore += coupleScore;
            ratedCount++;
          }

          return { ...m, _b: b, _e: e, _couple: coupleScore };
        });

        // Genel ortalama rozeti
        if (avgBadge) {
          if (ratedCount > 0) {
            const overallAvg = (totalCoupleScore / ratedCount).toFixed(1);
            avgBadge.textContent = `⭐ ${overallAvg} Ort.`;
            avgBadge.classList.remove('hidden');
          } else {
            avgBadge.classList.add('hidden');
          }
        }

        // Sıralama
        if (watchedSort === 'rating') {
          watchedWithScores.sort((a, b) => {
            const scA = a._couple !== null ? a._couple : -1;
            const scB = b._couple !== null ? b._couple : -1;
            if (scB !== scA) return scB - scA;
            return (b.watched_at || '').localeCompare(a.watched_at || '');
          });
        } else {
          // 'date' (varsayılan)
          watchedWithScores.sort((a, b) => (b.watched_at || '').localeCompare(a.watched_at || ''));
        }

        if (watchedWithScores.length === 0) {
          watchedContainer.innerHTML = `
            <div class="text-center py-8 text-slate-500 text-xs">
              Henüz birlikte izlediğiniz bir film yok. Yukarıdaki listeden izlediğiniz filmleri "✓ İzlendi" olarak işaretleyin! 🍿
            </div>
          `;
        } else {
          watchedContainer.innerHTML = watchedWithScores.map(m => {
            let tmdbId = m.tmdb_id;
            if (!tmdbId && (m.title === 'Dünyalı' || m.title === 'Dnyal' || (m.original_title && m.original_title.toLowerCase().includes('man from earth')))) {
              tmdbId = 13363;
            }
            let letterboxdUrl = tmdbId 
              ? `https://letterboxd.com/tmdb/${tmdbId}/` 
              : (m.original_title ? `https://letterboxd.com/search/${encodeURIComponent(m.original_title)}/` : `https://letterboxd.com/search/${encodeURIComponent(m.title)}/`);

            const posterImg = m.poster 
              ? `<img src="${m.poster}" loading="lazy" decoding="async" class="w-14 h-20 rounded-xl object-cover shrink-0 shadow-md">`
              : `<div class="w-14 h-20 rounded-xl bg-slate-800 flex items-center justify-center text-slate-500 text-xs shrink-0"><i class="fa-solid fa-film text-xl"></i></div>`;

            const origTitle = m.original_title && m.original_title.toLowerCase() !== m.title.toLowerCase() 
              ? (m.title === 'Dünyalı' ? 'The Man from Earth' : m.original_title)
              : (m.title === 'Dünyalı' ? 'The Man from Earth' : '');

            // İzlenme tarihi formatı
            let watchedDateStr = 'Birlikte izlendi';
            if (m.watched_at) {
              const dParts = m.watched_at.split(' ')[0].split('-');
              if (dParts.length === 3) {
                const day = dParts[2];
                const month = monthNamesTr[parseInt(dParts[1], 10) - 1] || dParts[1];
                const year = dParts[0];
                watchedDateStr = `${day} ${month} ${year}'de izlendi`;
              }
            }

            // Ortak puan metni
            let coupleBadgeHtml = '';
            if (m._b !== null && m._e !== null) {
              coupleBadgeHtml = `<span class="text-amber-300 font-extrabold text-xs">⭐ ${m._couple.toFixed(1)} <span class="text-[9px] font-normal text-amber-400/80">/10</span></span>`;
            } else if (m._couple !== null) {
              coupleBadgeHtml = `<span class="text-amber-400/90 font-bold text-xs">⭐ ${m._couple.toFixed(1)} <span class="text-[8px] font-normal opacity-80">(1 oy)</span></span>`;
            } else {
              coupleBadgeHtml = `<span class="text-slate-500 text-[10px] font-medium">Puan Yok</span>`;
            }

            return `
              <div class="glass rounded-2xl p-3 border border-slate-800 hover:border-slate-700/80 transition-all bg-slate-900/60 space-y-2.5 shadow-sm">
                <!-- Üst Bilgi: Poster + Başlık + Tarih + Sil Butonu -->
                <div class="flex items-start gap-3">
                  ${posterImg}
                  <div class="min-w-0 flex-1">
                    <div class="flex items-start justify-between gap-1">
                      <h5 class="text-xs font-bold text-white leading-tight">
                        ${escapeHtml(m.title)}
                        ${origTitle ? `<span class="text-[10px] font-normal text-slate-400 block">${escapeHtml(origTitle)}</span>` : ''}
                      </h5>
                      <button onclick="deleteMovie('${m.id}')" class="text-slate-500 hover:text-rose-400 transition p-1 shrink-0" title="Sil">
                        <i class="fa-regular fa-trash-can text-xs"></i>
                      </button>
                    </div>
                    <div class="flex items-center gap-2 mt-1 text-[10px] text-slate-400">
                      <span>📅 ${watchedDateStr}</span>
                      ${m.rating ? `<span class="text-amber-400/80 font-medium">• TMDB ⭐ ${m.rating}</span>` : ''}
                    </div>
                  </div>
                </div>

                <!-- Alt Bilgi: Linkler & Listeye Geri Taşı -->
                <div class="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2">
                  <a href="${letterboxdUrl}" target="_blank" rel="noopener noreferrer" class="btn-letterboxd-safe" title="Letterboxd'da Aç">
                    <span class="w-2 h-2 rounded-full bg-[#00e054]"></span> Letterboxd <i class="fa-solid fa-arrow-up-right-from-square text-[9px] opacity-70"></i>
                  </a>
                  <button onclick="toggleMovie('${m.id}')" class="btn-rewatch-safe" title="İzleme Listesine Geri Taşı">
                    <i class="fa-solid fa-arrow-rotate-left text-xs"></i> <span>Listeye Al</span>
                  </button>
                </div>

                <!-- Alt Bilgi: PUANLAMA KUTULARI (Deniz, Ece, Ortak) -->
                <div class="pt-2 border-t border-slate-800/80 grid grid-cols-3 gap-1.5">
                  <!-- Deniz Puanı -->
                  <div onclick="openRatingModal('${m.id}', 'member1')" class="cursor-pointer p-2 rounded-xl border transition active:scale-95 flex flex-col items-center justify-center ${
                    m._b !== null 
                      ? 'bg-blue-950/30 border-blue-500/40 hover:border-blue-400' 
                      : 'bg-slate-900/80 border-dashed border-slate-700 hover:border-blue-500/50'
                  }" title="Deniz'ın puanını düzenle">
                    <span class="text-[10px] text-blue-300 font-semibold flex items-center gap-1">
                      👨🏻‍💻 Deniz
                    </span>
                    <div class="mt-0.5">
                      ${m._b !== null 
                        ? `<span class="text-xs font-black text-blue-400">⭐ ${m._b}<span class="text-[9px] font-normal text-slate-400">/10</span></span>` 
                        : `<span class="text-[10px] font-semibold text-slate-400 underline decoration-dotted">Puan Ver</span>`}
                    </div>
                  </div>

                  <!-- Ece Puanı -->
                  <div onclick="openRatingModal('${m.id}', 'member2')" class="cursor-pointer p-2 rounded-xl border transition active:scale-95 flex flex-col items-center justify-center ${
                    m._e !== null 
                      ? 'bg-rose-950/30 border-rose-500/40 hover:border-rose-400' 
                      : 'bg-slate-900/80 border-dashed border-slate-700 hover:border-rose-500/50'
                  }" title="Ece'in puanını düzenle">
                    <span class="text-[10px] text-rose-300 font-semibold flex items-center gap-1">
                      👩🏻‍💼 Ece
                    </span>
                    <div class="mt-0.5">
                      ${m._e !== null 
                        ? `<span class="text-xs font-black text-rose-400">⭐ ${m._e}<span class="text-[9px] font-normal text-slate-400">/10</span></span>` 
                        : `<span class="text-[10px] font-semibold text-slate-400 underline decoration-dotted">Puan Ver</span>`}
                    </div>
                  </div>

                  <!-- Çift Ortalaması -->
                  <div class="p-2 rounded-xl border border-amber-500/30 bg-amber-500/10 flex flex-col items-center justify-center">
                    <span class="text-[10px] text-amber-300 font-semibold flex items-center gap-1">
                      🐝 Ortak
                    </span>
                    <div class="mt-0.5">
                      ${coupleBadgeHtml}
                    </div>
                  </div>
                </div>
              </div>
            `;
          }).join('');
        }
      }

      initMovieSortable();
    }

    // Movie search input listener
    document.addEventListener('DOMContentLoaded', () => {
      const searchInput = document.getElementById('movieSearchInput');
      if (searchInput) {
        searchInput.addEventListener('input', (e) => {
          const val = e.target.value;
          const clearBtn = document.getElementById('movieSearchClear');
          if (clearBtn) clearBtn.classList.toggle('hidden', !val);

          clearTimeout(movieSearchTimeout);
          movieSearchTimeout = setTimeout(() => {
            searchMoviesTMDB(val);
          }, 320);
        });
      }
    });

    // ==========================================
    // 📳 HAPTİK DOKUNUŞ MOTORU (HAPTIC ENGINE)
    // ==========================================
    function triggerHaptic(type = 'light') {
      if (!('vibrate' in navigator)) return;
      try {
        switch (type) {
          case 'light': navigator.vibrate(12); break;
          case 'medium': navigator.vibrate(25); break;
          case 'success': navigator.vibrate([15, 30, 20]); break;
          case 'love': navigator.vibrate([40, 60, 40, 120, 50, 70, 50]); break;
          case 'delete': navigator.vibrate([35, 35, 35]); break;
        }
      } catch (e) {}
    }

    // ==========================================
    // 📡 GÖZLEMLENEBİLİRLİK (CLIENT TELEMETRY)
    // ==========================================
    let lastClientErrorReportedAt = 0;
    function reportClientError(errData) {
      const now = Date.now();
      if (now - lastClientErrorReportedAt < 10000) return;
      lastClientErrorReportedAt = now;
      try {
        fetch('api.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Arilar-PIN': currentPin || '' },
          body: JSON.stringify({
            action: 'log_client_error',
            message: errData.message || 'Unknown Error',
            source: errData.source || window.location.href,
            lineno: errData.lineno || 0,
            colno: errData.colno || 0,
            stack: errData.stack || ''
          })
        }).catch(() => {});
      } catch(e) {}
    }

    window.addEventListener('error', function(event) {
      reportClientError({
        message: event.message,
        source: event.filename,
        lineno: event.lineno,
        colno: event.colno,
        stack: event.error ? event.error.stack : ''
      });
    });

    window.addEventListener('unhandledrejection', function(event) {
      reportClientError({
        message: 'Unhandled Promise: ' + (event.reason ? (event.reason.message || event.reason) : 'unknown'),
        stack: event.reason && event.reason.stack ? event.reason.stack : ''
      });
    });

    // ==========================================
    // ✨ HAFTALIK AİLE ÖZETİ (WEEKLY RECAP)
    // ==========================================
    function openWeeklyRecapModal() {
      triggerHaptic('light');
      const modal = document.getElementById('weeklyRecapModal');
      if (!modal) return;
      calculateWeeklyRecap();
      modal.classList.remove('hidden');
      document.body.style.overflow = 'hidden';
    }

    function closeWeeklyRecapModal() {
      triggerHaptic('light');
      const modal = document.getElementById('weeklyRecapModal');
      if (modal) modal.classList.add('hidden');
      document.body.style.overflow = '';
    }

    function calculateWeeklyRecap() {
      try {
        const now = new Date();
        const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        const sevenDaysStr = sevenDaysAgo.toISOString().split('T')[0];

        // Biten görevler (t.completed_at veya t.done_at kontrolü)
        const tasksList = Array.isArray(allTasks) ? allTasks : [];
        const doneThisWeek = tasksList.filter(t => {
          if (!t.done) return false;
          const compDate = (t.completed_at || t.done_at || t.created_at || '').slice(0, 10);
          return compDate ? compDate >= sevenDaysStr : true;
        });

        const countTasksEl = document.getElementById('recapTasksCount');
        const noteTasksEl = document.getElementById('recapTasksNote');
        if (countTasksEl) countTasksEl.innerText = doneThisWeek.length;
        if (noteTasksEl) noteTasksEl.innerText = doneThisWeek.length > 0 ? `${doneThisWeek.length} ev işi tamamlandı! 🎉` : 'Yeni işler bekliyor';

        const listEl = document.getElementById('recapTasksList');
        if (listEl) {
          if (doneThisWeek.length === 0) {
            listEl.innerHTML = '<div class="text-[11px] text-slate-500 italic p-2 text-center">Bu hafta biten kayıt bulunamadı. Birlikte yeni başarılara! ✨</div>';
          } else {
            listEl.innerHTML = doneThisWeek.slice(0, 8).map(t => {
              const taskText = t.text || t.title || 'Görev';
              const doneByName = (t.completed_by && (t.completed_by.name || t.completed_by)) || t.done_by || '';
              return `
                <div class="flex items-center gap-2 p-2 rounded-xl bg-slate-900/90 border border-slate-800">
                  <span class="text-emerald-400 text-xs font-bold">✓</span>
                  <span class="text-xs font-medium text-slate-200 truncate flex-1">${escapeHtml(taskText)}</span>
                  ${doneByName ? `<span class="text-[10px] text-slate-400 font-medium px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700">${escapeHtml(doneByName)}</span>` : ''}
                </div>
              `;
            }).join('');
          }
        }

        // İzlenen filmler
        const moviesList = Array.isArray(allMovies) ? allMovies : [];
        const watchedThisWeek = moviesList.filter(m => {
          if (!m.watched) return false;
          const wDate = (m.watched_at || m.added_at || '').slice(0, 10);
          return wDate ? wDate >= sevenDaysStr : true;
        });
        const countMoviesEl = document.getElementById('recapMoviesCount');
        const noteMoviesEl = document.getElementById('recapMoviesNote');
        if (countMoviesEl) countMoviesEl.innerText = watchedThisWeek.length;
        if (noteMoviesEl) noteMoviesEl.innerText = watchedThisWeek.length > 0 ? `${watchedThisWeek.length} film izlendi 🍿` : 'Film listesi hazır 🎬';

        // Tartı ölçümleri (Fit Çift)
        const weights = (allHealth && allHealth.weights) || [];
        const weighInsThisWeek = weights.filter(w => (w.date || '') >= sevenDaysStr);
        const countHealthEl = document.getElementById('recapHealthCount');
        const noteHealthEl = document.getElementById('recapHealthNote');
        if (countHealthEl) countHealthEl.innerText = `${weighInsThisWeek.length} Ölçüm`;
        if (noteHealthEl) noteHealthEl.innerText = weighInsThisWeek.length > 0 ? 'İstikrarlı takip ⚖️' : 'Bu hafta tartılalım';

        // Sevgi & Mood Paylaşımı
        const moodEntries = (allMood && allMood.entries ? allMood.entries : []).filter(e => (e.date || '') >= sevenDaysStr);
        const countLoveEl = document.getElementById('recapLoveCount');
        if (countLoveEl) {
          if (moodEntries.length > 0) {
            countLoveEl.innerText = `${moodEntries.length} Mood ❤️`;
          } else {
            countLoveEl.innerText = 'Aktif ❤️';
          }
        }

        // Ortak harcama tutarı
        const expensesThisWeek = (allFinance && allFinance.expenses ? allFinance.expenses : []).filter(e => (e.date || '') >= sevenDaysStr);
        const totalSpent = expensesThisWeek.reduce((sum, e) => sum + (parseFloat(e.amount) || 0), 0);

        // Bütçe dengesi
        const financeTextEl = document.getElementById('recapFinanceText');
        if (financeTextEl) {
          financeTextEl.innerText = totalSpent > 0 
            ? `Bu hafta ortak ${formatCurrency(totalSpent)} harcama ve fatura dayanışma içinde yönetildi.`
            : 'Bu hafta henüz ortak harcama kaydedilmedi.';
        }

        // ── Çift Puanı Hesapla ──────────────────────────────────────────────
        const coupleScore = (doneThisWeek.length * 10) + (watchedThisWeek.length * 15) + (weighInsThisWeek.length * 5) + (moodEntries.length * 5);
        const scoreEl = document.getElementById('recapCoupleScore');
        const scoreLabelEl = document.getElementById('recapCoupleLabel');
        const scoreNoteEl = document.getElementById('recapCoupleNote');
        if (scoreEl) scoreEl.innerText = coupleScore;
        if (scoreLabelEl) {
          if (coupleScore >= 200) scoreLabelEl.innerText = '👑 Efsane Çift';
          else if (coupleScore >= 100) scoreLabelEl.innerText = '🏆 Süper Çift';
          else if (coupleScore >= 50) scoreLabelEl.innerText = '⭐ İyi Çift';
          else scoreLabelEl.innerText = '💪 Devam Et!';
        }
        if (scoreNoteEl) scoreNoteEl.innerText = coupleScore >= 100 ? 'Harika bir hafta! 🎉' : 'Her puan birlikte kazanılır';
      } catch (err) {
        console.error('calculateWeeklyRecap error:', err);
      }
    }



    // ==========================================
    // ⚖️ TARTI & KİLO TAKİBİ
    // ==========================================
    function openWeightModal() {
      triggerHaptic('light');
      const modal = document.getElementById('weightModal');
      if (!modal) return;
      const today = new Date();
      document.getElementById('weightDateInput').value = today.toISOString().split('T')[0];
      document.getElementById('weightTimeInput').value = today.toTimeString().slice(0, 5);
      document.getElementById('weightInput').value = '';
      document.getElementById('weightNoteInput').value = '';
      selectWeightUser(currentUser && currentUser.id === 'member2' ? 'member2' : 'member1');
      modal.classList.remove('hidden');
      setTimeout(() => document.getElementById('weightInput').focus(), 150);
    }

    function closeWeightModal() {
      triggerHaptic('light');
      const modal = document.getElementById('weightModal');
      if (modal) modal.classList.add('hidden');
    }

    function selectWeightUser(user) {
      triggerHaptic('light');
      const userIdInput = document.getElementById('weightUserId');
      const btnMember1 = document.getElementById('btnWeightUserMember1');
      const btnMember2 = document.getElementById('btnWeightUserMember2');
      if (userIdInput) userIdInput.value = user;

      if (user === 'member1') {
        if (btnMember1) btnMember1.className = 'py-2.5 rounded-xl border border-blue-500/40 bg-blue-500/20 text-blue-300 font-bold text-xs flex items-center justify-center gap-1.5 transition';
        if (btnMember2) btnMember2.className = 'py-2.5 rounded-xl border border-slate-800 bg-slate-900 text-slate-400 font-bold text-xs flex items-center justify-center gap-1.5 transition';
      } else {
        if (btnMember1) btnMember1.className = 'py-2.5 rounded-xl border border-slate-800 bg-slate-900 text-slate-400 font-bold text-xs flex items-center justify-center gap-1.5 transition';
        if (btnMember2) btnMember2.className = 'py-2.5 rounded-xl border border-rose-500/40 bg-rose-500/20 text-rose-300 font-bold text-xs flex items-center justify-center gap-1.5 transition';
      }
    }

    async function handleSaveWeight(e) {
      e.preventDefault();
      triggerHaptic('medium');
      const userId = document.getElementById('weightUserId').value;
      const weightRaw = document.getElementById('weightInput').value.trim();
      const weightVal = parseCurrency(weightRaw);
      const date = document.getElementById('weightDateInput').value;
      const time = document.getElementById('weightTimeInput').value;
      const note = document.getElementById('weightNoteInput').value.trim();

      if (!weightVal || weightVal < 30 || weightVal > 250) {
        showToast('Lütfen geçerli bir kilo giriniz (30 - 250 kg)');
        return;
      }

      const submitBtn = document.getElementById('btnSaveWeightSubmit');
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerText = 'Kaydediliyor...';
      }

      try {
        const res = await fetch('api.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Arilar-PIN': currentPin },
          body: JSON.stringify({
            action: 'add_weight',
            user_id: userId,
            weight: weightVal,
            date,
            time,
            note
          })
        });
        const d = await res.json();
        if (d.success) {
          triggerHaptic('success');
          allHealth = d.health;
          renderHealth();
          closeWeightModal();
          showToast(`${userId === 'member1' ? 'Deniz' : 'Ece'} için ${weightVal} kg kaydedildi! 🏃`);
        } else {
          showToast(d.message || 'Kilo kaydedilemedi');
        }
      } catch (err) {
        showToast('Bağlantı hatası oluştu');
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerText = 'Kiloyu Kaydet ⚖️';
        }
      }
    }

    async function deleteWeight(id) {
      if (!confirm('Bu tartı kaydını silmek istiyor musunuz?')) return;
      triggerHaptic('delete');
      try {
        const res = await fetch('api.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Arilar-PIN': currentPin },
          body: JSON.stringify({ action: 'delete_weight', id })
        });
        const d = await res.json();
        if (d.success) {
          allHealth = d.health;
          renderHealth();
          showToast('Kilo kaydı silindi');
        }
      } catch (err) {}
    }

    function openTargetModal() {
      triggerHaptic('light');
      const modal = document.getElementById('targetModal');
      if (!modal) return;
      const targets = allHealth.targets || { member1: 75.0, member2: 54.0 };
      document.getElementById('targetMember1Input').value = targets.member1 || 75.0;
      document.getElementById('targetMember2Input').value = targets.member2 || 54.0;
      modal.classList.remove('hidden');
    }

    function closeTargetModal() {
      triggerHaptic('light');
      const modal = document.getElementById('targetModal');
      if (modal) modal.classList.add('hidden');
    }

    async function handleSaveTargets() {
      triggerHaptic('medium');
      const member1Target = parseCurrency(document.getElementById('targetMember1Input').value);
      const member2Target = parseCurrency(document.getElementById('targetMember2Input').value);

      try {
        if (member1Target >= 30) {
          await fetch('api.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Arilar-PIN': currentPin },
            body: JSON.stringify({ action: 'set_target_weight', user_id: 'member1', target_weight: member1Target })
          });
        }
        if (member2Target >= 30) {
          const res = await fetch('api.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Arilar-PIN': currentPin },
            body: JSON.stringify({ action: 'set_target_weight', user_id: 'member2', target_weight: member2Target })
          });
          const d = await res.json();
          if (d.success) allHealth = d.health;
        }
        triggerHaptic('success');
        renderHealth();
        closeTargetModal();
        showToast('Fit Çift hedef kiloları güncellendi 🎯');
      } catch (err) {
        showToast('Hedef kaydedilemedi');
      }
    }

    function renderHealth() {
      const weights = allHealth.weights || [];
      const targets = allHealth.targets || { member1: 75.0, member2: 54.0 };

      // Deniz Stats
      const member1Weights = weights.filter(w => w.user_id === 'member1').sort((a, b) => (b.date + ' ' + (b.time || '')).localeCompare(a.date + ' ' + (a.time || '')));
      const member2Weights = weights.filter(w => w.user_id === 'member2').sort((a, b) => (b.date + ' ' + (b.time || '')).localeCompare(a.date + ' ' + (a.time || '')));

      // Update Deniz Summary
      const curMember1 = member1Weights[0] ? member1Weights[0].weight : null;
      const prevMember1 = member1Weights[1] ? member1Weights[1].weight : null;
      const elMember1Cur = document.getElementById('fitMember1Current');
      const elMember1Target = document.getElementById('fitMember1Target');
      const elMember1Rem = document.getElementById('fitMember1Remaining');
      const elMember1Trend = document.getElementById('fitMember1Trend');
      const elMember1Progress = document.getElementById('fitMember1ProgressBar');

      if (elMember1Target) elMember1Target.innerText = (targets.member1 || 75.0).toFixed(1);
      if (curMember1) {
        if (elMember1Cur) elMember1Cur.innerText = curMember1.toFixed(1);
        const rem = curMember1 - (targets.member1 || 75.0);
        if (elMember1Rem) elMember1Rem.innerText = rem > 0 ? `${rem.toFixed(1)} kg kaldı` : 'Hedefe Ulaşıldı! 🏆';
        if (elMember1Progress) {
          const startWeight = member1Weights[member1Weights.length - 1]?.weight || (curMember1 + 5);
          const totalToLose = startWeight - (targets.member1 || 75.0);
          const lostSoFar = startWeight - curMember1;
          const pct = totalToLose > 0 ? Math.min(100, Math.max(5, (lostSoFar / totalToLose) * 100)) : 100;
          elMember1Progress.style.width = pct + '%';
        }
        if (prevMember1 !== null && elMember1Trend) {
          const diff = curMember1 - prevMember1;
          if (diff < 0) {
            elMember1Trend.className = 'text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300';
            elMember1Trend.innerText = `${diff.toFixed(1)} kg`;
          } else if (diff > 0) {
            elMember1Trend.className = 'text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300';
            elMember1Trend.innerText = `+${diff.toFixed(1)} kg`;
          } else {
            elMember1Trend.innerText = 'Sabit';
          }
        }
      } else {
        if (elMember1Cur) elMember1Cur.innerText = '--';
        if (elMember1Rem) elMember1Rem.innerText = 'Kayıt yok';
      }

      // Update Ece Summary
      const curMember2 = member2Weights[0] ? member2Weights[0].weight : null;
      const prevMember2 = member2Weights[1] ? member2Weights[1].weight : null;
      const elMember2Cur = document.getElementById('fitMember2Current');
      const elMember2Target = document.getElementById('fitMember2Target');
      const elMember2Rem = document.getElementById('fitMember2Remaining');
      const elMember2Trend = document.getElementById('fitMember2Trend');
      const elMember2Progress = document.getElementById('fitMember2ProgressBar');

      if (elMember2Target) elMember2Target.innerText = (targets.member2 || 54.0).toFixed(1);
      if (curMember2) {
        if (elMember2Cur) elMember2Cur.innerText = curMember2.toFixed(1);
        const rem = curMember2 - (targets.member2 || 54.0);
        if (elMember2Rem) elMember2Rem.innerText = rem > 0 ? `${rem.toFixed(1)} kg kaldı` : 'Hedefe Ulaşıldı! 🏆';
        if (elMember2Progress) {
          const startWeight = member2Weights[member2Weights.length - 1]?.weight || (curMember2 + 4);
          const totalToLose = startWeight - (targets.member2 || 54.0);
          const lostSoFar = startWeight - curMember2;
          const pct = totalToLose > 0 ? Math.min(100, Math.max(5, (lostSoFar / totalToLose) * 100)) : 100;
          elMember2Progress.style.width = pct + '%';
        }
        if (prevMember2 !== null && elMember2Trend) {
          const diff = curMember2 - prevMember2;
          if (diff < 0) {
            elMember2Trend.className = 'text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300';
            elMember2Trend.innerText = `${diff.toFixed(1)} kg`;
          } else if (diff > 0) {
            elMember2Trend.className = 'text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300';
            elMember2Trend.innerText = `+${diff.toFixed(1)} kg`;
          } else {
            elMember2Trend.innerText = 'Sabit';
          }
        }
      } else {
        if (elMember2Cur) elMember2Cur.innerText = '--';
        if (elMember2Rem) elMember2Rem.innerText = 'Kayıt yok';
      }

      const totalBadge = document.getElementById('fitTotalEntriesBadge');
      if (totalBadge) totalBadge.innerText = `${weights.length} kayıt`;

      // Render History List (last 8 entries)
      const listEl = document.getElementById('weightHistoryList');
      if (listEl) {
        if (weights.length === 0) {
          listEl.innerHTML = '<div class="text-xs text-slate-500 italic p-3 text-center">Henüz tartı kaydı girilmedi. Tartıldığınızda buradan kaydedin! ⚖️</div>';
        } else {
          const sortedAll = [...weights].sort((a, b) => (b.date + ' ' + (b.time || '')).localeCompare(a.date + ' ' + (a.time || '')));
          listEl.innerHTML = sortedAll.slice(0, 8).map(w => {
            const isMember1 = w.user_id === 'member1';
            const badgeColor = isMember1 ? 'bg-blue-500/20 text-blue-300 border-blue-500/30' : 'bg-rose-500/20 text-rose-300 border-rose-500/30';
            return `
              <div class="flex items-center justify-between p-2.5 rounded-2xl bg-slate-900/90 border border-slate-800">
                <div class="flex items-center gap-2.5">
                  <span class="text-[10px] font-bold px-2 py-0.5 rounded-full border ${badgeColor}">
                    ${isMember1 ? '👨🏻‍💻 Deniz' : '👩🏻‍💼 Ece'}
                  </span>
                  <div>
                    <div class="flex items-baseline gap-1">
                      <span class="text-sm font-black text-white font-mono">${parseFloat(w.weight).toFixed(1)}</span>
                      <span class="text-[10px] text-slate-400">kg</span>
                    </div>
                    <div class="text-[10px] text-slate-400">
                      ${w.date} ${w.time || ''} ${w.note ? '• ' + escapeHtml(w.note) : ''}
                    </div>
                  </div>
                </div>
                <button onclick="deleteWeight('${w.id}')" class="text-slate-500 hover:text-rose-400 p-1.5 active:scale-90 transition" title="Sil">
                  <i class="fa-regular fa-trash-can text-xs"></i>
                </button>
              </div>
            `;
          }).join('');
        }
      }

      renderWeightChart();
    }

    function renderWeightChart() {
      const canvas = document.getElementById('weightChart');
      if (!canvas) return;

      const weights = allHealth.weights || [];
      const sorted = [...weights].sort((a, b) => (a.date + ' ' + (a.time || '')).localeCompare(b.date + ' ' + (b.time || '')));
      const dateMap = {};
      sorted.forEach(w => {
        const d = w.date.slice(5);
        if (!dateMap[d]) dateMap[d] = { member1: null, member2: null };
        dateMap[d][w.user_id] = parseFloat(w.weight);
      });

      const labels = Object.keys(dateMap);
      const member1Data = labels.map(l => dateMap[l].member1);
      const member2Data = labels.map(l => dateMap[l].member2);

      if (weightChartInstance) {
        weightChartInstance.destroy();
      }

      if (labels.length === 0) {
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.font = '12px sans-serif';
        ctx.fillStyle = '#64748b';
        ctx.textAlign = 'center';
        ctx.fillText('Henüz kilo ölçümü girilmedi', canvas.width / 2, canvas.height / 2);
        return;
      }

      const ctx = canvas.getContext('2d');
      weightChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
          labels: labels,
          datasets: [
            {
              label: 'Deniz (kg)',
              data: member1Data,
              borderColor: '#3b82f6',
              backgroundColor: 'rgba(59, 130, 246, 0.15)',
              borderWidth: 2.5,
              tension: 0.3,
              spanGaps: true,
              pointBackgroundColor: '#3b82f6',
              pointRadius: 4
            },
            {
              label: 'Ece (kg)',
              data: member2Data,
              borderColor: '#f43f5e',
              backgroundColor: 'rgba(244, 63, 94, 0.15)',
              borderWidth: 2.5,
              tension: 0.3,
              spanGaps: true,
              pointBackgroundColor: '#f43f5e',
              pointRadius: 4
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              labels: {
                color: '#cbd5e1',
                font: { size: 10, weight: 'bold' },
                boxWidth: 12
              }
            },
            tooltip: {
              callbacks: {
                label: function(context) {
                  return `${context.dataset.label}: ${context.parsed.y} kg`;
                }
              }
            }
          },
          scales: {
            x: {
              grid: { color: 'rgba(51, 65, 85, 0.3)' },
              ticks: { color: '#94a3b8', font: { size: 9 } }
            },
            y: {
              grid: { color: 'rgba(51, 65, 85, 0.3)' },
              ticks: { color: '#94a3b8', font: { size: 9 } }
            }
          }
        }
      });
    }

    // ==========================================
    // 💾 FELAKET KURTARMA & CANLI YEDEK (DISASTER RECOVERY)
    // ==========================================
    function downloadLiveBackup() {
      triggerHaptic('medium');
      if (!currentPin) {
        showToast('Yedek indirmek için lütfen PIN ile giriş yapın');
        return;
      }
      if (!currentUser || currentUser.id !== 'member1') {
        showToast('Yedek alma yetkisi sadece Deniz kullanıcısına aittir');
        return;
      }
      showToast('Yedek paketi hazırlanıyor... 💾');
      window.location.href = `api.php?action=download_backup&pin=${encodeURIComponent(currentPin)}`;
    }

    async function checkSystemHealth() {
      if (!currentPin || !currentUser || currentUser.id !== 'member1') return;
      try {
        const res = await fetch(`api.php?action=health&pin=${encodeURIComponent(currentPin)}`);
        const d = await res.json();
        if (d.success) {
          const diskEl = document.getElementById('sysDiskFree');
          const backupEl = document.getElementById('sysBackupsCount');
          const phpEl = document.getElementById('sysPhpVersion');
          if (diskEl && d.storage && d.storage.disk_free_mb) {
            diskEl.innerText = (d.storage.disk_free_mb > 1024) 
              ? (d.storage.disk_free_mb / 1024).toFixed(1) + ' GB' 
              : d.storage.disk_free_mb + ' MB';
          }
          if (backupEl && d.storage) {
            backupEl.innerText = `${d.storage.backups_count || 0} Adet`;
          }
          if (phpEl && d.php_version) {
            phpEl.innerText = 'v' + d.php_version.split('.').slice(0, 2).join('.');
          }
        }
      } catch(e) {}
    }

    // ==========================================
    // 🧠 MOOD PULSE (RUH HALİ NABZI)
    // ==========================================
    function toggleMoreMoods(forceOpen) {
      triggerHaptic('light');
      const container = document.getElementById('moreMoodsContainer');
      const icon = document.getElementById('moreMoodsIcon');
      const label = document.getElementById('moreMoodsLabel');
      if (!container) return;
      const willOpen = forceOpen !== undefined ? forceOpen : container.classList.contains('hidden');
      if (willOpen) {
        container.classList.remove('hidden');
        if (icon) icon.className = 'fa-solid fa-chevron-up text-[10px] transition-transform duration-200';
        if (label) label.innerText = 'Daha az göster';
      } else {
        container.classList.add('hidden');
        if (icon) icon.className = 'fa-solid fa-chevron-down text-[10px] transition-transform duration-200';
        // Label'ı renderMood içeriğine göre güncelle
        if (label) {
          const today = new Date().toISOString().split('T')[0];
          const myEntry = (allMood.entries || []).find(e => currentUser && e.user_id === currentUser.id && e.date === today);
          const mainEmojis = ['😊', '🙂', '😐', '😔', '😤'];
          if (myEntry && !mainEmojis.includes(myEntry.emoji)) {
            label.innerText = `Daha fazla ifade (Seçili: ${myEntry.emoji})`;
          } else {
            label.innerText = 'Daha fazla ifade (Hasta, Yorgun vb.)';
          }
        }
      }
    }

    async function saveMood(emoji) {
      triggerHaptic('light');
      // Kullanıcı herhangi bir ifade seçtiğinde liste hemen kapansın/normale dönsün
      toggleMoreMoods(false);
      const pin = currentPin || (currentUser && currentUser.pin) || localStorage.getItem('arilar_pin') || '';
      const token = localStorage.getItem('arilar_token');
      const headers = { 'Content-Type': 'application/json' };
      if (pin) headers['X-Arilar-PIN'] = pin;
      if (token) headers['Authorization'] = `Bearer ${token}`;

      try {
        const r = await fetch('api.php', {
          method: 'POST',
          headers: headers,
          body: JSON.stringify({ action: 'add_mood', emoji })
        });
        const d = await r.json();
        if (d.success) {
          allMood = d.mood;
          renderMood();
          if (currentTab === 'home') renderHoneyCategories();
          lastDataETag = '';
          showToast('Ruh halin kaydedildi ' + emoji);
        } else {
          showToast(d.message || 'Bir hata oluştu');
        }
      } catch(e) { showToast('Bağlantı hatası'); }
    }

    function renderMood() {
      if (!allMood || !currentUser) return;
      const today = new Date().toISOString().split('T')[0];
      const entries = allMood.entries || [];

      // Kendi bugünkü modu
      const myEntry = entries.find(e => e.user_id === currentUser.id && e.date === today);
      const partnerEntry = entries.find(e => e.user_id !== currentUser.id && e.date === today);

      // Emoji butonlarını güncelle
      document.querySelectorAll('.mood-btn').forEach(btn => {
        const emoji = btn.dataset.emoji;
        const isActive = myEntry && myEntry.emoji === emoji;
        const isMore = btn.dataset.more === '1';
        const baseClass = isMore
          ? 'mood-btn py-2 rounded-2xl border text-xl flex items-center justify-center transition active:scale-95'
          : 'mood-btn flex-1 py-2 rounded-2xl border text-xl flex items-center justify-center transition active:scale-95';
        btn.className = `${baseClass} ${
          isActive
            ? 'bg-violet-500/30 border-violet-400 scale-105 shadow-md shadow-violet-500/25 ring-1 ring-violet-400/50'
            : 'bg-slate-900/80 border-slate-700 hover:border-violet-500/50'
        }`;
      });

      // Ekstra bir ifade mi seçilmiş kontrolü (Ana 5'li dışında)
      const mainEmojis = ['😊', '🙂', '😐', '😔', '😤'];
      const extraPill = document.getElementById('moodSelectedExtraPill');
      const extraEmojiSpan = document.getElementById('moodSelectedExtraEmoji');
      const moreLabel = document.getElementById('moreMoodsLabel');

      if (myEntry && !mainEmojis.includes(myEntry.emoji)) {
        if (extraPill && extraEmojiSpan) {
          extraEmojiSpan.innerText = myEntry.emoji;
          extraPill.classList.remove('hidden');
        }
        if (moreLabel && document.getElementById('moreMoodsContainer')?.classList.contains('hidden')) {
          moreLabel.innerText = `Daha fazla ifade (Seçili: ${myEntry.emoji})`;
        }
      } else {
        if (extraPill) extraPill.classList.add('hidden');
        if (moreLabel && document.getElementById('moreMoodsContainer')?.classList.contains('hidden')) {
          moreLabel.innerText = 'Daha fazla ifade (Hasta, Yorgun vb.)';
        }
      }

      // Kendi bugün rozeti
      const badge = document.getElementById('moodTodayBadge');
      if (badge) {
        if (myEntry) { badge.innerText = myEntry.emoji; badge.classList.remove('hidden'); }
        else { badge.classList.add('hidden'); }
      }

      // Partner modu
      const partnerRow = document.getElementById('moodPartnerRow');
      const partnerText = document.getElementById('moodPartnerText');
      if (partnerEntry && partnerRow && partnerText) {
        const partnerName = currentUser.name === 'Deniz' ? 'Ece' : 'Deniz';
        partnerRow.classList.remove('hidden');
        if (myEntry && myEntry.emoji === partnerEntry.emoji) {
          partnerText.innerHTML = `<span class="text-violet-300 font-bold">🎉 İkiniz de bugün ${partnerEntry.emoji} hissediyorsunuz!</span>`;
        } else {
          partnerText.innerHTML = `${partnerName} bugün <strong class="text-white">${partnerEntry.emoji}</strong> hissediyor`;
        }
      } else if (partnerRow) {
        partnerRow.classList.add('hidden');
      }

      // Son 14 günün zaman çizgisi
      const timeline = document.getElementById('moodTimeline');
      if (!timeline) return;
      const days = [];
      for (let i = 13; i >= 0; i--) {
        const d = new Date(); d.setDate(d.getDate() - i);
        days.push(d.toISOString().split('T')[0]);
      }
      const isMe = uid => uid === currentUser.id;
      timeline.innerHTML = days.map(day => {
        const myE = entries.find(e => e.user_id === currentUser.id && e.date === day);
        const ptE = entries.find(e => e.user_id !== currentUser.id && e.date === day);
        const dayLabel = day.slice(8); // DD
        return `<div class="flex flex-col items-center gap-0.5 min-w-[1.8rem]">
          <span class="text-sm leading-none">${myE ? myE.emoji : '·'}</span>
          <span class="text-[9px] text-slate-600">${dayLabel}</span>
          <span class="text-sm leading-none">${ptE ? ptE.emoji : '·'}</span>
        </div>`;
      }).join('');
    }

    // ==========================================
    // 🗳️ KARAR JURiSi (DECISION JURY)
    // ==========================================
    function openDecisionModal() {
      triggerHaptic('light');
      const modal = document.getElementById('decisionModal');
      if (!modal) return;
      ['decisionQuestionInput','decOpt1','decOpt2','decOpt3','decOpt4'].forEach(id => {
        const el = document.getElementById(id); if (el) el.value = '';
      });
      modal.classList.remove('hidden');
      setTimeout(() => document.getElementById('decisionQuestionInput')?.focus(), 150);
    }

    function closeDecisionModal() {
      triggerHaptic('light');
      const modal = document.getElementById('decisionModal');
      if (modal) modal.classList.add('hidden');
    }

    async function handleCreateDecision(e) {
      e.preventDefault();
      if (!currentPin) return;
      const question = document.getElementById('decisionQuestionInput').value.trim();
      const opts = ['decOpt1','decOpt2','decOpt3','decOpt4']
        .map(id => document.getElementById(id).value.trim())
        .filter(Boolean);
      if (opts.length < 2) { showToast('En az 2 seçenek giriniz!'); return; }
      try {
        const r = await fetch('api.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Arilar-PIN': currentPin },
          body: JSON.stringify({ action: 'create_decision', question, options: opts })
        });
        const d = await r.json();
        if (d.success) {
          allDecisions = d.decisions;
          closeDecisionModal();
          renderDecisions();
          lastDataETag = '';
          showToast('Karar sorusu yayınlandı! 🗳️');
        } else {
          showToast(d.message || 'Bir hata oluştu');
        }
      } catch(e) { showToast('Bağlantı hatası'); }
    }

    async function voteDecision(decisionId, voteIndex) {
      triggerHaptic('medium');
      if (!currentPin) return;
      try {
        const r = await fetch('api.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Arilar-PIN': currentPin },
          body: JSON.stringify({ action: 'vote_decision', decision_id: decisionId, vote_index: voteIndex })
        });
        const d = await r.json();
        if (d.success) {
          allDecisions = d.decisions;
          renderDecisions();
          lastDataETag = '';
          const dec = (allDecisions.decisions || []).find(x => x.id === decisionId);
          if (dec && dec.revealed) {
            showToast('🎉 Oylar açıklandı!');
          } else {
            showToast('Oyun kaydedildi! ✓');
          }
        } else {
          showToast(d.message || 'Bir hata oluştu');
        }
      } catch(e) { showToast('Bağlantı hatası'); }
    }

    async function deleteDecision(decisionId) {
      triggerHaptic('medium');
      if (!currentPin) return;
      try {
        const r = await fetch('api.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Arilar-PIN': currentPin },
          body: JSON.stringify({ action: 'delete_decision', decision_id: decisionId })
        });
        const d = await r.json();
        if (d.success) {
          allDecisions = d.decisions;
          renderDecisions();
          lastDataETag = '';
          showToast('Karar silindi');
        }
      } catch(e) { showToast('Bağlantı hatası'); }
    }

    function renderDecisions() {
      const container = document.getElementById('decisionsList');
      if (!container || !currentUser) return;
      const decs = (allDecisions.decisions || []);
      if (decs.length === 0) {
        container.innerHTML = `<div class="text-center py-3 text-[11px] text-slate-500">Henüz karar sorusu yok. ➕ butonuyla ekleyin!</div>`;
        return;
      }
      container.innerHTML = decs.map(dec => {
        const myVote = dec.votes[currentUser.id];
        const partnerVote = dec.votes[currentUser.id === 'member1' ? 'member2' : 'member1'];
        const iVoted = myVote !== null;
        const partnerVoted = partnerVote !== null;
        const isRevealed = dec.revealed;

        if (isRevealed) {
          // Açıklanmış oy
          return `<div class="p-3 rounded-2xl bg-slate-900/90 border border-teal-500/30 space-y-2">
            <div class="flex items-start justify-between gap-2">
              <div class="text-xs font-bold text-white leading-relaxed">${escapeHtml(dec.question)}</div>
              <button onclick="deleteDecision('${dec.id}')" class="text-slate-600 hover:text-rose-400 text-xs shrink-0 mt-0.5" title="Sil">✕</button>
            </div>
            <div class="grid grid-cols-2 gap-1.5">
              ${dec.options.map((opt, idx) => {
                const vB = dec.votes.member1 === idx;
                const vE = dec.votes.member2 === idx;
                const bothPicked = vB && vE;
                return `<div class="px-2.5 py-2 rounded-xl text-xs font-semibold border ${bothPicked ? 'bg-teal-500/30 border-teal-400 text-teal-200' : (vB || vE) ? 'bg-slate-800 border-slate-600 text-white' : 'bg-slate-900/50 border-slate-800 text-slate-500'}">
                  ${escapeHtml(opt)} ${vB ? '👨🏻' : ''} ${vE ? '👩🏻' : ''}
                </div>`;
              }).join('')}
            </div>
            <div class="text-[10px] text-teal-400 font-semibold">✅ Oylar açıklandı!</div>
          </div>`;
        } else {
          // Aktif oy
          if (iVoted) {
            return `<div class="p-3 rounded-2xl bg-slate-900/90 border border-slate-700 space-y-2">
              <div class="text-xs font-bold text-white">${escapeHtml(dec.question)}</div>
              <div class="text-[11px] text-emerald-400 font-semibold flex items-center gap-1.5">✓ Sen oyladın!</div>
              ${partnerVoted ? '<div class="text-[11px] text-teal-400 font-semibold animate-pulse">✓ Eş de oyladı — açıklanıyor... 🎉</div>' : '<div class="text-[11px] text-slate-500">⏳ Eş henüz oylamamış</div>'}
            </div>`;
          } else {
            return `<div class="p-3 rounded-2xl bg-slate-900/90 border border-amber-500/30 space-y-2">
              <div class="text-xs font-bold text-white">${escapeHtml(dec.question)}</div>
              <div class="text-[10px] text-amber-400/80 font-medium">Eşini etkilemeden oyunu kullan 🔒</div>
              <div class="grid grid-cols-2 gap-1.5">
                ${dec.options.map((opt, idx) =>
                  `<button onclick="voteDecision('${dec.id}', ${idx})" class="px-2 py-2 rounded-xl text-xs font-semibold bg-slate-800 border border-slate-700 text-white hover:border-teal-400 hover:bg-teal-500/10 transition active:scale-95">
                    ${escapeHtml(opt)}
                  </button>`
                ).join('')}
              </div>
              ${partnerVoted ? '<div class="text-[11px] text-teal-400/70 font-semibold">✓ Eş zaten oyladı — sıra sende!</div>' : ''}
              <button onclick="deleteDecision('${dec.id}')" class="text-[10px] text-slate-600 hover:text-rose-400 transition">Soruyu sil</button>
            </div>`;
          }
        }
      }).join('');
    }

    // ==========================================
    // ⚡ FAB - HIZLI EYLEM BUTONU
    // ==========================================
    function triggerFAB() {
      triggerHaptic('medium');
      if (currentTab === 'home') {
        // Ana sayfadan hızlı görev eklemeye git
        switchTab('tasks');
        setTimeout(() => {
          const inp = document.getElementById('newTaskInput');
          if (inp) { inp.focus(); inp.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
        }, 150);
      } else if (currentTab === 'tasks') {
        // Görev ekleme formuna focus
        const inp = document.getElementById('newTaskInput');
        if (inp) { inp.focus(); inp.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
      } else if (currentTab === 'finance') {
        // Harcama ekle modalını aç
        const btn = document.querySelector('[onclick="openAddExpenseModal()"]');
        if (btn) btn.click();
        else { switchTab('finance'); setTimeout(() => document.querySelector('[onclick="openAddExpenseModal()"]')?.click(), 300); }
      } else if (currentTab === 'activities') {
        // Kilo gir
        openWeightModal();
      } else if (currentTab === 'calendar') {
        const btn = document.querySelector('[onclick="openAddEventModal()"]');
        if (btn) btn.click();
      } else if (currentTab === 'garage') {
        const btn = document.querySelector('[onclick="openAddWarrantyModal()"]');
        if (btn) btn.click();
      }
    }

    // ==========================================
    // 📋 BUGÜN BANDI (TODAY STRIP)
    // ==========================================
    function renderTodayStrip() {
      const strip = document.getElementById('todayStrip');
      if (!strip) return;
      const today = new Date().toISOString().split('T')[0];
      const chips = [];

      // Bugünkü etkinlikler
      const todayEvents = allEvents.filter(ev => {
        if (ev.date === today) return true;
        if (ev.recurring === 'yearly' && ev.date && ev.date.slice(5) === today.slice(5)) return true;
        return false;
      });
      if (todayEvents.length > 0) {
        chips.push(`<button onclick="switchTab('calendar')" class="flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/20 border border-rose-500/30 text-rose-300 text-[11px] font-semibold whitespace-nowrap active:scale-95 transition">
          🎉 ${todayEvents.length} Özel Gün
        </button>`);
      }

      // Bekleyen görevler
      const pendingTasks = allTasks.filter(t => !t.done);
      if (pendingTasks.length > 0) {
        chips.push(`<span class="flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/25 text-amber-300 text-[11px] font-semibold whitespace-nowrap">
          📋 ${pendingTasks.length} Görev Bekliyor
        </span>`);
      }

      // 7 gün içinde vadeli faturalar
      const sevenDays = new Date(); sevenDays.setDate(sevenDays.getDate() + 7);
      const sevenStr = sevenDays.toISOString().split('T')[0];
      const urgentBills = (allFinance.bills || []).filter(bill => {
        const currentMonth = today.slice(0, 7);
        const isPaid = bill.paid_months && bill.paid_months[currentMonth];
        if (isPaid) return false;
        const dueDate = `${today.slice(0, 8)}${String(bill.due_day).padStart(2, '0')}`;
        return dueDate >= today && dueDate <= sevenStr;
      });
      if (urgentBills.length > 0) {
        chips.push(`<button onclick="switchTab('finance')" class="flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/25 text-emerald-300 text-[11px] font-semibold whitespace-nowrap active:scale-95 transition">
          💳 ${urgentBills.length} Fatura Yaklaşıyor
        </button>`);
      }

      // Araç yaklaşan tarih
      const vehicleAlerts = [];
      if (allVehicles.inspection_date) {
        const diff = Math.round((new Date(allVehicles.inspection_date) - new Date(today)) / 86400000);
        if (diff > 0 && diff <= 30) vehicleAlerts.push(`Muayene ${diff}g`);
      }
      if (allVehicles.insurance_date) {
        const diff = Math.round((new Date(allVehicles.insurance_date) - new Date(today)) / 86400000);
        if (diff > 0 && diff <= 30) vehicleAlerts.push(`Sigorta ${diff}g`);
      }
      if (vehicleAlerts.length > 0) {
        chips.push(`<button onclick="switchTab('garage')" class="flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-500/15 border border-blue-500/25 text-blue-300 text-[11px] font-semibold whitespace-nowrap active:scale-95 transition">
          🚗 ${vehicleAlerts.join(' • ')}
        </button>`);
      }

      strip.innerHTML = chips.length > 0
        ? chips.join('')
        : `<span class="text-[11px] text-slate-600 italic px-1 py-1.5">Bugün her şey yolunda 🐝</span>`;
    }

    // ==========================================
    // 🧼 EV DÜZENİ & ODA TEMİZLİK BARLARI (SWEEPY / TODY TARZI)
    // ==========================================
    function switchTasksSubTab(subTab) {
      triggerHaptic('light');
      currentTasksSubTab = subTab;
      const btnList = document.getElementById('btn-tasks-sub-list');
      const btnMarket = document.getElementById('btn-tasks-sub-market');
      const btnRooms = document.getElementById('btn-tasks-sub-rooms');
      const subList = document.getElementById('tasksSubList');
      const subMarket = document.getElementById('tasksSubMarket');
      const subRooms = document.getElementById('tasksSubRooms');

      [subList, subMarket, subRooms].forEach(el => el && el.classList.add('hidden'));
      [btnList, btnMarket, btnRooms].forEach(b => {
        if (b) b.className = 'flex-1 py-2 rounded-xl text-xs font-bold text-slate-400 hover:text-white transition flex items-center justify-center gap-1';
      });

      if (subTab === 'list') {
        if (btnList) btnList.className = 'flex-1 py-2 rounded-xl text-xs font-bold bg-amber-500 text-slate-950 shadow transition flex items-center justify-center gap-1';
        if (subList) subList.classList.remove('hidden');
        renderTasks();
      } else if (subTab === 'market') {
        if (btnMarket) btnMarket.className = 'flex-1 py-2 rounded-xl text-xs font-bold bg-amber-500 text-slate-950 shadow transition flex items-center justify-center gap-1';
        if (subMarket) subMarket.classList.remove('hidden');
        renderShopping();
      } else if (subTab === 'rooms') {
        if (btnRooms) btnRooms.className = 'flex-1 py-2 rounded-xl text-xs font-bold bg-amber-500 text-slate-950 shadow transition flex items-center justify-center gap-1';
        if (subRooms) subRooms.classList.remove('hidden');
        renderRooms();
      }
    }

    function switchRoomsView(view) {
      triggerHaptic('light');
      currentRoomsView = view;
      const btnMap = document.getElementById('btn-rooms-view-map');
      const btnList = document.getElementById('btn-rooms-view-list');
      const mapView = document.getElementById('roomsMapView');
      const listView = document.getElementById('roomsListView');

      if (view === 'map') {
        if (btnMap) btnMap.className = 'px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-500 text-slate-950 shadow transition flex items-center gap-1';
        if (btnList) btnList.className = 'px-2.5 py-1 rounded-lg text-xs font-bold text-slate-400 hover:text-white transition flex items-center gap-1';
        if (mapView) mapView.classList.remove('hidden');
        if (listView) listView.classList.add('hidden');
      } else {
        if (btnList) btnList.className = 'px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-500 text-slate-950 shadow transition flex items-center gap-1';
        if (btnMap) btnMap.className = 'px-2.5 py-1 rounded-lg text-xs font-bold text-slate-400 hover:text-white transition flex items-center gap-1';
        if (listView) listView.classList.remove('hidden');
        if (mapView) mapView.classList.add('hidden');
      }
    }

    function calculateRoomFreshness(room) {
      const now = new Date();
      let lastCleaned = now;
      if (room.last_cleaned_at) {
        lastCleaned = new Date(room.last_cleaned_at.replace(' ', 'T'));
      } else {
        lastCleaned = new Date(now.getTime() - ((room.period_days || 4) * 86400000));
      }
      const elapsedMs = Math.max(0, now.getTime() - lastCleaned.getTime());
      const elapsedHours = elapsedMs / 3600000;
      const periodHours = (room.period_days || 4) * 24;
      const percent = Math.max(0, Math.min(100, Math.round((1 - (elapsedHours / periodHours)) * 100)));

      let statusText = 'Mis Gibi 🌿';
      let badgeColor = 'emerald';
      let statusClass = 'text-emerald-400 bg-emerald-500/20 border-emerald-500/30';
      let barColor = 'bg-emerald-500';
      let pinBg = 'bg-emerald-500 text-slate-950 ring-2 ring-emerald-300 shadow-lg shadow-emerald-500/40';

      if (percent < 25) {
        statusText = 'Temizlik Vakti! 🚨';
        badgeColor = 'rose';
        statusClass = 'text-rose-400 bg-rose-500/20 border-rose-500/30';
        barColor = 'bg-rose-500';
        pinBg = 'bg-rose-600 text-white ring-2 ring-rose-400 shadow-xl shadow-rose-500/60 animate-bounce';
      } else if (percent < 60) {
        statusText = 'Zamanı Yaklaşıyor ⚠️';
        badgeColor = 'amber';
        statusClass = 'text-amber-400 bg-amber-500/20 border-amber-500/30';
        barColor = 'bg-amber-500';
        pinBg = 'bg-amber-500 text-slate-950 ring-2 ring-amber-300 shadow-md shadow-amber-500/40';
      }

      let timeAgoText = 'Yeni temizlendi';
      if (elapsedHours >= 24) {
        const daysAgo = Math.floor(elapsedHours / 24);
        timeAgoText = `${daysAgo} gün önce`;
      } else if (elapsedHours >= 1) {
        timeAgoText = `${Math.floor(elapsedHours)} saat önce`;
      }

      return {
        percent,
        statusText,
        badgeColor,
        statusClass,
        barColor,
        pinBg,
        timeAgoText,
        elapsedHours,
        periodDays: room.period_days || 4
      };
    }

    function renderRooms() {
      const rooms = allRooms.rooms || [];
      if (!rooms.length) return;

      // 1. Genel Ev Temizlik Skoru Hesapla
      let totalPercent = 0;
      let urgentCount = 0;
      rooms.forEach(r => {
        const calc = calculateRoomFreshness(r);
        totalPercent += calc.percent;
        if (calc.percent < 25) urgentCount++;
      });
      const avgPercent = Math.round(totalPercent / rooms.length);

      const houseBadge = document.getElementById('houseScoreBadge');
      const houseText = document.getElementById('houseScoreText');
      const houseBar = document.getElementById('houseProgressBar');
      const alertBadge = document.getElementById('roomsAlertBadge');

      if (houseBadge) {
        houseBadge.innerText = `%${avgPercent}`;
        if (avgPercent >= 70) houseBadge.className = 'text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-black font-mono border border-emerald-500/30';
        else if (avgPercent >= 40) houseBadge.className = 'text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-black font-mono border border-amber-500/30';
        else houseBadge.className = 'text-[10px] px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 font-black font-mono border border-rose-500/30';
      }

      if (houseText) {
        if (urgentCount > 0) houseText.innerHTML = `<span class="text-rose-400 font-semibold">${urgentCount} odanın acil temizlik vakti geldi! 🚨</span>`;
        else if (avgPercent >= 80) houseText.innerText = 'Tüm odalar pırıl pırıl, harika gidiyorsunuz! 🌿';
        else houseText.innerText = 'Genel düzen dengeli, birkaç odayı tazeleyebiliriz ✨';
      }

      if (houseBar) {
        houseBar.style.width = `${avgPercent}%`;
        if (avgPercent >= 70) houseBar.className = 'h-full rounded-full transition-all duration-700 bg-emerald-500 shadow-sm shadow-emerald-500/50';
        else if (avgPercent >= 40) houseBar.className = 'h-full rounded-full transition-all duration-700 bg-amber-500 shadow-sm shadow-amber-500/50';
        else houseBar.className = 'h-full rounded-full transition-all duration-700 bg-rose-500 shadow-sm shadow-rose-500/50';
      }

      if (alertBadge) {
        alertBadge.classList.toggle('hidden', urgentCount === 0);
      }

      // 2. Kuş Bakışı Pinleri Çiz
      renderMapPins();

      // 3. Seçili Odanın Eylem Kartını Çiz
      renderSelectedRoomActionCard();

      // 4. Liste Görünümünü Çiz
      renderRoomsList();
    }

    function renderMapPins() {
      const container = document.getElementById('floorPlanPinsContainer');
      if (!container) return;
      const rooms = allRooms.rooms || [];

      container.innerHTML = rooms.map(r => {
        const calc = calculateRoomFreshness(r);
        const isSelected = r.id === activeSelectedRoomId;
        const coords = r.coords || { x: 50, y: 50 };

        return `
          <button type="button" onclick="selectRoomForDetail('${r.id}')" 
                  class="absolute z-20 transition-all duration-300 transform -translate-x-1/2 -translate-y-1/2 cursor-pointer focus:outline-none ${isSelected ? 'scale-125 z-30' : 'hover:scale-110'}"
                  style="left: ${coords.x}%; top: ${coords.y}%;" title="${escapeHtml(r.name)} (%${calc.percent})">
            <div class="px-1.5 py-0.5 rounded-full ${calc.pinBg} ${isSelected ? 'ring-4 ring-white shadow-2xl' : ''} flex items-center gap-1 text-[10px] font-black tracking-tight select-none">
              <span class="text-xs leading-none">${r.icon}</span>
              <span class="font-mono text-[9px]">%${calc.percent}</span>
            </div>
          </button>
        `;
      }).join('');
    }

    function selectRoomForDetail(roomId) {
      triggerHaptic('light');
      activeSelectedRoomId = roomId;
      renderMapPins();
      renderSelectedRoomActionCard();
    }

    function renderSelectedRoomActionCard() {
      const container = document.getElementById('selectedRoomActionCard');
      if (!container) return;
      const rooms = allRooms.rooms || [];
      const room = rooms.find(r => r.id === activeSelectedRoomId) || rooms[0];
      if (!room) return;

      const calc = calculateRoomFreshness(room);
      const lastCleanedBy = room.last_cleaned_by || null;
      const cleanerName = lastCleanedBy ? `${lastCleanedBy.avatar || ''} ${escapeHtml(lastCleanedBy.name || '')}` : 'Henüz kaydedilmedi';

      container.innerHTML = `
        <div class="flex items-start justify-between gap-2">
          <div class="flex items-center gap-2.5">
            <span class="w-11 h-11 rounded-2xl bg-slate-800 border border-slate-700 flex items-center justify-center text-2xl shadow-inner shrink-0">
              ${room.icon}
            </span>
            <div>
              <div class="flex items-center gap-2">
                <h4 class="text-sm font-black text-white">${escapeHtml(room.name)}</h4>
                <span class="text-[10px] px-2 py-0.5 rounded-full font-bold border ${calc.statusClass}">
                  ${calc.statusText}
                </span>
              </div>
              <p class="text-[10px] text-slate-400 mt-0.5">${escapeHtml(room.desc || '')}</p>
            </div>
          </div>
          <button onclick="openRoomPeriodModal('${room.id}')" class="w-8 h-8 rounded-xl bg-slate-800/80 border border-slate-700 text-slate-400 hover:text-amber-400 flex items-center justify-center text-xs transition" title="Döngüyü Değiştir">
            <i class="fa-solid fa-gear"></i>
          </button>
        </div>

        <!-- İLERLEME BARI VE METRİKLER -->
        <div class="space-y-1.5 p-3 rounded-2xl bg-slate-900/90 border border-slate-800">
          <div class="flex items-center justify-between text-[11px]">
            <span class="text-slate-400 font-medium">Tazelik Düzeyi</span>
            <span class="font-black font-mono text-white text-xs">%${calc.percent}</span>
          </div>
          <div class="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
            <div class="${calc.barColor} h-full rounded-full transition-all duration-500" style="width: ${calc.percent}%"></div>
          </div>
          <div class="flex items-center justify-between text-[10px] text-slate-400 pt-0.5">
            <span>Döngü: <strong class="text-slate-300">${calc.periodDays} günde bir</strong></span>
            <span>Son: <strong class="text-slate-300">${calc.timeAgoText}</strong></span>
          </div>
        </div>

        <!-- SON TEMİZLEYEN BİLGİSİ & BÜYÜK TEMİZLEDİM BUTONU -->
        <div class="flex items-center justify-between gap-3 pt-1">
          <div class="text-[11px] text-slate-400 truncate">
            <span class="text-[10px] text-slate-500 block">Son Temizleyen</span>
            <span class="font-semibold text-slate-300 truncate">${cleanerName}</span>
          </div>

          <button onclick="cleanRoom('${room.id}')" class="py-2.5 px-5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-lg shadow-emerald-500/25 active:scale-95 transition shrink-0">
            <i class="fa-solid fa-sparkles"></i> ✨ Temizledim
          </button>
        </div>
      `;
    }

    function renderRoomsList() {
      const container = document.getElementById('roomsListView');
      if (!container) return;
      const rooms = [...(allRooms.rooms || [])];
      // Temizlik gereksinimi en acil olanları başa al
      rooms.sort((a, b) => {
        const ca = calculateRoomFreshness(a);
        const cb = calculateRoomFreshness(b);
        return ca.percent - cb.percent;
      });

      container.innerHTML = rooms.map(room => {
        const calc = calculateRoomFreshness(room);
        const lastCleanedBy = room.last_cleaned_by || null;
        const cleanerName = lastCleanedBy ? `${lastCleanedBy.avatar || ''} ${escapeHtml(lastCleanedBy.name || '')}` : 'Henüz kaydedilmedi';

        return `
          <div class="glass rounded-2xl p-3.5 border border-slate-800 space-y-2.5 transition active:scale-[0.99]">
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-2">
                <span class="text-xl">${room.icon}</span>
                <div>
                  <h4 class="text-xs font-bold text-white">${escapeHtml(room.name)}</h4>
                  <span class="text-[10px] text-slate-400">${calc.periodDays} günde bir • Son: ${calc.timeAgoText}</span>
                </div>
              </div>
              <span class="text-[10px] px-2 py-0.5 rounded-full font-bold border ${calc.statusClass}">
                ${calc.statusText}
              </span>
            </div>

            <!-- BAR -->
            <div class="space-y-1">
              <div class="flex items-center justify-between text-[10px]">
                <span class="text-slate-500">${cleanerName}</span>
                <span class="font-bold font-mono text-white">%${calc.percent}</span>
              </div>
              <div class="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
                <div class="${calc.barColor} h-full rounded-full transition-all duration-500" style="width: ${calc.percent}%"></div>
              </div>
            </div>

            <!-- EYLEM BUTONLARI -->
            <div class="flex items-center justify-between pt-1 border-t border-slate-800/60">
              <button onclick="openRoomPeriodModal('${room.id}')" class="text-[10px] text-slate-500 hover:text-slate-300 transition flex items-center gap-1">
                <i class="fa-solid fa-gear text-[9px]"></i> Döngüyü Ayarla
              </button>
              <button onclick="cleanRoom('${room.id}')" class="py-1.5 px-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-slate-950 font-bold text-[11px] flex items-center gap-1 shadow-md active:scale-95 transition">
                ✨ Temizledim
              </button>
            </div>
          </div>
        `;
      }).join('');
    }

    async function cleanRoom(roomId) {
      triggerHaptic('medium');
      if (!currentPin) return;
      try {
        const res = await fetch('api.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Arilar-PIN': currentPin },
          body: JSON.stringify({ action: 'clean_room', room_id: roomId })
        });
        const d = await res.json();
        if (d.success) {
          allRooms = d.rooms;
          activeSelectedRoomId = roomId;
          renderRooms();
          lastDataETag = '';
          const r = (allRooms.rooms || []).find(x => x.id === roomId);
          showToast(`✨ ${r ? r.name : 'Oda'} pırıl pırıl yapıldı!`);
        } else {
          showToast(d.message || 'Hata oluştu');
        }
      } catch(e) {
        showToast('Bağlantı hatası');
      }
    }

    function openRoomPeriodModal(roomId) {
      triggerHaptic('light');
      const modal = document.getElementById('roomPeriodModal');
      if (!modal) return;
      const rooms = allRooms.rooms || [];
      const room = rooms.find(r => r.id === roomId);
      if (!room) return;

      document.getElementById('periodModalRoomId').value = room.id;
      document.getElementById('periodModalIcon').innerText = room.icon;
      document.getElementById('periodModalTitle').innerText = room.name;
      document.getElementById('periodModalDaysInput').value = room.period_days || 4;

      modal.classList.remove('hidden');
    }

    function closeRoomPeriodModal() {
      triggerHaptic('light');
      const modal = document.getElementById('roomPeriodModal');
      if (modal) modal.classList.add('hidden');
    }

    async function handleSaveRoomPeriod(e) {
      e.preventDefault();
      triggerHaptic('light');
      if (!currentPin) return;
      const roomId = document.getElementById('periodModalRoomId').value;
      const days = parseInt(document.getElementById('periodModalDaysInput').value, 10);
      if (isNaN(days) || days < 1) return;

      try {
        const res = await fetch('api.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Arilar-PIN': currentPin },
          body: JSON.stringify({ action: 'update_room_period', room_id: roomId, period_days: days })
        });
        const d = await res.json();
        if (d.success) {
          allRooms = d.rooms;
          closeRoomPeriodModal();
          renderRooms();
          lastDataETag = '';
          showToast('Döngü güncellendi ✓');
        } else {
          showToast(d.message || 'Hata oluştu');
        }
      } catch(e) {
        showToast('Bağlantı hatası');
      }
    }

    // ==========================================
    // 🐝 KOVAN ENERJİSİ, ÖDÜL SANDIĞI & MİKRO-FARK ETME (KUDOS)
    // ==========================================
    function renderHive() {
      const energy = Math.min(100, Math.max(0, allHive.energy || 0));
      const level = allHive.level || 1;
      const levelName = allHive.level_name || 'Yeni Yuva 🏠';
      const streak = allHive.streak || 1;

      // Üst çubuk
      const topName = document.getElementById('topHiveLevelName');
      const topNum = document.getElementById('topHiveLevelNum');
      const topStreak = document.getElementById('topHiveStreakBadge');
      const topBar = document.getElementById('topHiveProgressBar');

      if (topName) topName.innerText = levelName;
      if (topNum) topNum.innerText = `Sv. ${level}`;
      if (topStreak) topStreak.innerHTML = `🔥 ${streak} Gün Streak`;
      if (topBar) topBar.style.width = `${energy}%`;

      // Sandık modalı
      const modLvl = document.getElementById('modalHiveLevelBadge');
      const modEng = document.getElementById('modalHiveEnergyVal');
      const modStrk = document.getElementById('modalHiveStreakVal');
      const modBar = document.getElementById('modalHiveProgressBar');

      if (modLvl) modLvl.innerText = `Sv. ${level}`;
      if (modEng) modEng.innerText = `${energy} / 100`;
      if (modStrk) modStrk.innerText = `🔥 ${streak} Gün Streak`;
      if (modBar) modBar.style.width = `${energy}%`;

      renderHiveCoupons();
      renderKudosBanner();
    }

    function renderHiveCoupons() {
      const container = document.getElementById('modalCouponsList');
      const countBadge = document.getElementById('modalCouponCount');
      if (!container) return;

      const coupons = allHive.coupons || [];
      const activeCount = coupons.filter(c => !c.used).length;
      if (countBadge) countBadge.innerText = `(${activeCount} aktif / ${coupons.length} toplam)`;

      if (coupons.length === 0) {
        container.innerHTML = `
          <div class="text-center py-8 text-slate-500 text-xs">
            <span class="text-2xl block mb-2">🎁</span>
            Henüz kupon açılmadı.<br>Kovan enerjisini doldurarak yeni kuponlar kazanın!
          </div>
        `;
        return;
      }

      container.innerHTML = coupons.map(c => {
        if (c.used) {
          return `
            <div class="p-3 rounded-2xl bg-slate-900/60 border border-slate-800 opacity-60 flex items-center justify-between text-xs">
              <div>
                <span class="line-through font-bold text-slate-400 block">${c.title}</span>
                <span class="text-[10px] text-slate-500">${c.description || ''}</span>
                <span class="text-[9px] text-emerald-400 block mt-0.5">✓ Kullanıldı (${c.used_by || 'Eş'})</span>
              </div>
              <span class="text-xs text-slate-600 font-mono">Kullanıldı</span>
            </div>
          `;
        } else {
          return `
            <div class="p-3.5 rounded-2xl bg-gradient-to-r from-amber-500/15 via-slate-900 to-amber-500/10 border border-amber-500/30 shadow-md flex items-center justify-between gap-2">
              <div class="min-w-0 flex-1">
                <h4 class="text-xs font-bold text-amber-300 truncate">${c.title}</h4>
                <p class="text-[10px] text-slate-300 leading-relaxed mt-0.5">${c.description || ''}</p>
                <span class="text-[9px] text-amber-400/80 font-mono block mt-1">Açılış: ${c.unlocked_at ? c.unlocked_at.split(' ')[0] : 'Aktif'}</span>
              </div>
              <button onclick="redeemCoupon('${c.id}')" class="shrink-0 px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-xs shadow-md shadow-amber-500/20 active:scale-95 transition">
                Kullan 🎁
              </button>
            </div>
          `;
        }
      }).join('');
    }

    function openHiveRewardsModal() {
      triggerHaptic('light');
      renderHive();
      const modal = document.getElementById('hiveRewardsModal');
      if (modal) modal.classList.remove('hidden');
    }

    function closeHiveRewardsModal(e) {
      if (e && e.target && e.target.id !== 'hiveRewardsModal') return;
      triggerHaptic('light');
      const modal = document.getElementById('hiveRewardsModal');
      if (modal) modal.classList.add('hidden');
    }

    function toggleAddCouponForm() {
      triggerHaptic('light');
      const box = document.getElementById('addCouponBox');
      if (box) box.classList.toggle('hidden');
    }

    async function saveCustomCoupon() {
      triggerHaptic('medium');
      const titleInput = document.getElementById('newCouponTitle');
      const descInput = document.getElementById('newCouponDesc');
      const title = (titleInput ? titleInput.value : '').trim();
      const desc = (descInput ? descInput.value : '').trim();

      if (!title) {
        showToast('Lütfen kupon başlığı girin');
        return;
      }

      try {
        const res = await fetch('api.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Arilar-PIN': currentPin },
          body: JSON.stringify({ action: 'add_coupon', title, description: desc })
        });
        const d = await res.json();
        if (d.success) {
          allHive = d.hive;
          if (titleInput) titleInput.value = '';
          if (descInput) descInput.value = '';
          toggleAddCouponForm();
          renderHive();
          showToast('Yeni kupon sandığa eklendi! 🎁');
        } else {
          showToast(d.message || 'Hata oluştu');
        }
      } catch (e) {
        showToast('Bağlantı hatası');
      }
    }

    async function redeemCoupon(couponId) {
      triggerHaptic('medium');
      if (!confirm('Bu kuponu şimdi kullanmak istiyor musunuz? Eşinize bildirim gidecek! 🎁')) return;

      try {
        const res = await fetch('api.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Arilar-PIN': currentPin },
          body: JSON.stringify({ action: 'redeem_coupon', coupon_id: couponId })
        });
        const d = await res.json();
        if (d.success) {
          allHive = d.hive;
          renderHive();
          showToast('Kupon kullanıldı! Tebrikler 🎉');
        } else {
          showToast(d.message || 'Hata oluştu');
        }
      } catch (e) {
        showToast('Bağlantı hatası');
      }
    }

    // ── SESSİZ ALKIŞ / MİKRO-FARK ETME (KUDOS) ───────────
    let currentActiveKudosId = null;
    let isKudosBannerDismissed = false;

    function dismissKudosBanner() {
      isKudosBannerDismissed = true;
      const banner = document.getElementById('kudosBanner');
      if (banner) banner.classList.add('hidden');
    }

    function renderKudosBanner() {
      const banner = document.getElementById('kudosBanner');
      const textEl = document.getElementById('kudosText');
      if (!banner || !textEl) return;

      const kudosList = allHive.recent_kudos || [];
      if (kudosList.length === 0 || !currentUser) {
        banner.classList.add('hidden');
        return;
      }

      if (isKudosBannerDismissed) {
        banner.classList.add('hidden');
        return;
      }

      // Eşimin yaptığı ve benim henüz tepki vermediğim en son kudos
      const unreacted = kudosList.find(kd => {
        if (kd.actor_id === currentUser.id) return false;
        const myReaction = (kd.reactions || []).some(r => r.by_id === currentUser.id);
        return !myReaction;
      });

      if (!unreacted) {
        banner.classList.add('hidden');
        return;
      }

      currentActiveKudosId = unreacted.id;
      textEl.innerText = `${unreacted.actor} az önce ${unreacted.action} ✨`;
      banner.classList.remove('hidden');
    }

    async function sendKudosReaction(emoji) {
      triggerHaptic('medium');
      if (!currentActiveKudosId) return;

      const pin = currentPin || (currentUser && currentUser.pin) || localStorage.getItem('arilar_pin') || '';
      const token = localStorage.getItem('arilar_token');
      const headers = { 'Content-Type': 'application/json' };
      if (pin) headers['X-Arilar-PIN'] = pin;
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const banner = document.getElementById('kudosBanner');
      if (banner) banner.classList.add('opacity-50', 'pointer-events-none');

      try {
        const res = await fetch('api.php', {
          method: 'POST',
          headers: headers,
          body: JSON.stringify({ action: 'react_kudos', kudos_id: currentActiveKudosId, emoji })
        });
        const d = await res.json();
        if (d.success) {
          allHive = d.hive;
          isKudosBannerDismissed = true;
          if (banner) banner.classList.add('hidden');
          showToast(`${emoji} Sevgin eşine iletildi!`);
          renderKudosBanner();
        } else {
          showToast(d.message || 'Bir sorun oluştu');
        }
      } catch (e) {
        showToast('Bağlantı hatası');
      } finally {
        if (banner) banner.classList.remove('opacity-50', 'pointer-events-none');
      }
    }

    // ── "BUGÜN BİZ" GÜNLÜK MİKRO-ANLATISI ────────────────
    // ── "BUGÜN BİZ" GÜNLÜK MİKRO-ANLATISI ────────────────
    function updateDailyNarrative() {
      const narrativeEl = document.getElementById('dailyNarrativeText');
      if (!narrativeEl) return;

      const now = new Date();
      const localYear = now.getFullYear();
      const localMonth = String(now.getMonth() + 1).padStart(2, '0');
      const localDay = String(now.getDate()).padStart(2, '0');
      const todayStr = `${localYear}-${localMonth}-${localDay}`;

      let member1Tasks = 0, member2Tasks = 0;
      (allTasks || []).forEach(t => {
        if (t.done && t.completed_at && t.completed_at.startsWith(todayStr)) {
          let by = '';
          if (t.completed_by && typeof t.completed_by === 'object') {
            by = (t.completed_by.id || t.completed_by.name || '').toLowerCase();
          } else if (typeof t.completed_by === 'string') {
            by = t.completed_by.toLowerCase();
          }
          if (by.includes('member1')) member1Tasks++;
          else if (by.includes('member2')) member2Tasks++;
        }
      });

      let cleanedRooms = (allRooms.rooms || []).filter(r => r.last_cleaned_at && r.last_cleaned_at.startsWith(todayStr));
      let parts = [];
      const isMember2 = currentUser && currentUser.id === 'member2';

      if (member1Tasks > 0) parts.push(isMember2 ? `Deniz ${member1Tasks} görev halletti` : `${member1Tasks} görev hallettin`);
      if (member2Tasks > 0) parts.push(isMember2 ? `${member2Tasks} görev bitirdin 👏` : `Ece ${member2Tasks} görev bitirdi 👏`);
      if (cleanedRooms.length > 0) parts.push(`${cleanedRooms.length} oda parlatıldı ✨`);
      if (allHive.adventure && allHive.adventure.completed) parts.push('günün macerası yapıldı 🎲');

      if (parts.length > 0) {
        narrativeEl.innerText = `Bugün ` + parts.join(', ') + `. Harika bir takımsınız! 🐝`;
      } else {
        narrativeEl.innerText = `Bugün birlikte harika bir gün olsun! Kovan enerjisi %${allHive.energy || 0} 🐝`;
      }
    }

    function calculateRoomDecay(room) {
      if (typeof calculateRoomFreshness === 'function') {
        const freshness = calculateRoomFreshness(room);
        return {
          decayPercent: Math.max(0, 100 - (freshness.percent || 0)),
          color: freshness.badgeColor || 'amber'
        };
      }
      return { decayPercent: 0, color: 'emerald' };
    }

    // ── ACİL TEMİZLİK CHIP'LERİ (HIZLI EYLEM) ───────────
    function renderUrgentRooms() {
      const row = document.getElementById('urgentRoomsRow');
      const container = document.getElementById('urgentRoomsChips');
      if (!row || !container) return;

      const rooms = allRooms.rooms || [];
      const urgent = [];
      rooms.forEach(r => {
        const decay = calculateRoomDecay(r);
        if (decay.decayPercent >= 45) {
          urgent.push({ room: r, decay: decay });
        }
      });
      urgent.sort((a, b) => b.decay.decayPercent - a.decay.decayPercent);

      if (urgent.length === 0) {
        row.classList.add('hidden');
        return;
      }

      row.classList.remove('hidden');
      container.innerHTML = urgent.slice(0, 4).map(u => {
        const color = u.decay.color === 'rose'
          ? 'border-rose-500/40 bg-rose-950/30 text-rose-300'
          : 'border-amber-500/40 bg-amber-950/30 text-amber-300';
        return `
          <div class="shrink-0 flex items-center gap-1.5 px-2.5 py-1 rounded-xl border ${color} text-xs font-semibold shadow-sm">
            <span>${u.room.icon} ${u.room.name}</span>
            <span class="text-[10px] font-mono opacity-80">%${u.decay.decayPercent}</span>
            <button onclick="cleanRoom('${u.room.id}')" class="px-2 py-0.5 rounded-lg bg-emerald-500/30 hover:bg-emerald-500/50 text-emerald-200 text-[10px] font-bold active:scale-95 transition">
              ✓ Temizle
            </button>
          </div>
        `;
      }).join('');
    }

    // ==========================================
    // 🎲 GÜNÜN ARI MACERASI (ÇİFT MİKRO-MACERASI)
    // ==========================================
    function renderAdventure() {
      const adv = allHive.adventure;
      const titleEl = document.getElementById('adventureTitle');
      const descEl = document.getElementById('adventureDesc');
      const btnEl = document.getElementById('btnCompleteAdventure');
      const badgeEl = document.getElementById('adventureCompletedBadge');

      if (!adv || !titleEl || !descEl) return;

      titleEl.innerText = adv.title;
      descEl.innerText = adv.description;

      if (adv.completed) {
        if (btnEl) btnEl.classList.add('hidden');
        if (badgeEl) {
          badgeEl.classList.remove('hidden');
          badgeEl.innerText = `✓ Tamamlandı (${adv.completed_by || 'Birlikte'}) +25 Enerji ✨`;
        }
      } else {
        if (btnEl) btnEl.classList.remove('hidden');
        if (badgeEl) badgeEl.classList.add('hidden');
      }
    }

    async function spinAdventure() {
      triggerHaptic('light');
      if (!currentPin) return;
      try {
        const res = await fetch('api.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Arilar-PIN': currentPin },
          body: JSON.stringify({ action: 'spin_adventure' })
        });
        const d = await res.json();
        if (d.success) {
          allHive = d.hive;
          renderAdventure();
          showToast('Yeni macera seçildi! 🎲');
        }
      } catch (e) {
        showToast('Bağlantı hatası');
      }
    }

    async function completeAdventure() {
      triggerHaptic('medium');
      if (!currentPin) return;
      try {
        const res = await fetch('api.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Arilar-PIN': currentPin },
          body: JSON.stringify({ action: 'complete_adventure' })
        });
        const d = await res.json();
        if (d.success) {
          allHive = d.hive;
          renderAdventure();
          renderHive();
          updateDailyNarrative();
          showToast('Tebrikler! Kovan +25 Enerji kazandı 🐝🎉');
        }
      } catch (e) {
        showToast('Bağlantı hatası');
      }
    }

    // ==========================================
    // 🛒 CANLI ORTAK MARKET & ALIŞVERİŞ LİSTESİ
    // ==========================================
    function setShoppingFilter(filter) {
      triggerHaptic('light');
      shoppingFilter = filter;
      const allBtn = document.getElementById('btn-shop-all');
      const pendingBtn = document.getElementById('btn-shop-pending');
      const doneBtn = document.getElementById('btn-shop-done');

      [allBtn, pendingBtn, doneBtn].forEach(b => {
        if (b) b.className = 'px-2.5 py-1 rounded-lg font-medium text-slate-400 hover:text-white transition';
      });

      if (filter === 'all' && allBtn) {
        allBtn.className = 'px-2.5 py-1 rounded-lg font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 transition';
      } else if (filter === 'pending' && pendingBtn) {
        pendingBtn.className = 'px-2.5 py-1 rounded-lg font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 transition';
      } else if (filter === 'done' && doneBtn) {
        doneBtn.className = 'px-2.5 py-1 rounded-lg font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 transition';
      }

      renderShopping();
    }

    function renderShopping() {
      const container = document.getElementById('shoppingListContainer');
      const pendingBadge = document.getElementById('shoppingPendingCountBadge');
      const subBadge = document.getElementById('shoppingSubBadge');
      if (!container) return;

      const items = allShopping.items || [];
      const pendingItems = items.filter(i => !i.done);
      const doneItems = items.filter(i => i.done);

      if (pendingBadge) pendingBadge.innerText = `${pendingItems.length} Alınacak`;
      if (subBadge) subBadge.innerText = `(${pendingItems.length})`;

      let displayItems = items;
      if (shoppingFilter === 'pending') displayItems = pendingItems;
      else if (shoppingFilter === 'done') displayItems = doneItems;

      if (displayItems.length === 0) {
        container.innerHTML = `
          <div class="text-center py-10 text-slate-500 text-xs">
            <span class="text-2xl block mb-2">🛒</span>
            ${shoppingFilter === 'done' ? 'Henüz alınan ürün yok.' : 'Listeniz tertemiz! Eksik bir şey yok.'}
          </div>
        `;
        return;
      }

      const catIcons = {
        manav: '🍎 Manav',
        kahvalti: '🧀 Kahvaltılık',
        sut: '🥛 Süt & Yoğurt',
        temizlik: '🧼 Temizlik',
        atistirmalik: '🍿 Atıştırmalık',
        diger: '📦 Diğer'
      };

      container.innerHTML = displayItems.map(it => {
        const catLabel = catIcons[it.category] || '📦 Ürün';
        const isDone = !!it.done;
        return `
          <div class="glass rounded-2xl p-3 border ${isDone ? 'border-slate-800 bg-slate-950/40 opacity-60' : 'border-slate-800 bg-slate-900/60'} flex items-center justify-between gap-2.5 transition">
            <div class="flex items-center gap-3 min-w-0 flex-1">
              <button onclick="toggleShoppingItem('${it.id}')" class="w-6 h-6 rounded-lg border ${isDone ? 'bg-emerald-500 border-emerald-500 text-slate-950' : 'border-slate-600 hover:border-amber-400'} flex items-center justify-center text-xs transition active:scale-90">
                ${isDone ? '<i class="fa-solid fa-check font-bold"></i>' : ''}
              </button>
              <div class="min-w-0 flex-1">
                <span class="text-xs font-semibold text-white block truncate ${isDone ? 'line-through text-slate-400' : ''}">${it.text}</span>
                <div class="flex items-center gap-2 text-[10px] text-slate-500 mt-0.5">
                  <span class="px-1.5 py-0.2 rounded bg-slate-800 text-slate-300 font-medium">${catLabel}</span>
                  <span>${it.added_by || 'Deniz'} ekledi</span>
                </div>
              </div>
            </div>
            <button onclick="deleteShoppingItem('${it.id}')" class="w-7 h-7 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-slate-800/80 flex items-center justify-center text-xs transition" title="Sil">
              <i class="fa-regular fa-trash-can"></i>
            </button>
          </div>
        `;
      }).join('');
    }

    async function addShoppingItemForm(e) {
      e.preventDefault();
      triggerHaptic('light');
      const input = document.getElementById('newShoppingItemInput');
      const text = (input ? input.value : '').trim();
      if (!text) return;

      const checkedCat = document.querySelector('input[name="shopCat"]:checked');
      const category = checkedCat ? checkedCat.value : 'diger';

      try {
        const res = await fetch('api.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Arilar-PIN': currentPin },
          body: JSON.stringify({ action: 'add_shopping_item', text, category })
        });
        const d = await res.json();
        if (d.success) {
          allShopping = d.shopping;
          if (input) input.value = '';
          renderShopping();
          showToast(`'${text}' listeye eklendi 🛒`);
        } else {
          showToast(d.message || 'Hata oluştu');
        }
      } catch (e) {
        showToast('Bağlantı hatası');
      }
    }

    async function toggleShoppingItem(id) {
      triggerHaptic('light');
      try {
        const res = await fetch('api.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Arilar-PIN': currentPin },
          body: JSON.stringify({ action: 'toggle_shopping_item', id })
        });
        const d = await res.json();
        if (d.success) {
          allShopping = d.shopping;
          renderShopping();
          if (d.hive) {
            allHive = d.hive;
            renderHive();
          }
        }
      } catch (e) {
        showToast('Bağlantı hatası');
      }
    }

    async function deleteShoppingItem(id) {
      triggerHaptic('light');
      try {
        const res = await fetch('api.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Arilar-PIN': currentPin },
          body: JSON.stringify({ action: 'delete_shopping_item', id })
        });
        const d = await res.json();
        if (d.success) {
          allShopping = d.shopping;
          renderShopping();
        }
      } catch (e) {
        showToast('Bağlantı hatası');
      }
    }

    async function clearCompletedShopping() {
      triggerHaptic('medium');
      if (!confirm('Alınmış ürünler silinsin mi?')) return;
      try {
        const res = await fetch('api.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Arilar-PIN': currentPin },
          body: JSON.stringify({ action: 'clear_completed_shopping' })
        });
        const d = await res.json();
        if (d.success) {
          allShopping = d.shopping;
          renderShopping();
          showToast('Alınanlar temizlendi ✓');
        } else {
          showToast(d.message || 'Hata oluştu');
        }
      } catch (e) {
        showToast('Bağlantı hatası');
      }
    }

    async function sendNotifyInMarket() {
      triggerHaptic('medium');
      try {
        const res = await fetch('api.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Arilar-PIN': currentPin },
          body: JSON.stringify({ action: 'notify_in_market' })
        });
        const d = await res.json();
        if (d.success) {
          showToast('Eşine markette olduğun bildirildi! 🛒🔔');
        } else {
          showToast(d.message || 'Hata oluştu');
        }
      } catch (e) {
        showToast('Bağlantı hatası');
      }
    }

    // ==========================================
    // ⚡ 3 DOKUNUŞ HIZLI HARCAMA ÇUBUĞU
    // ==========================================
    function setQuickExpCat(cat) {
      triggerHaptic('light');
      currentQuickExpCat = cat;
      const group = document.getElementById('quickExpenseCatGroup');
      if (!group) return;
      group.querySelectorAll('.quick-cat-btn').forEach(btn => {
        if (btn.getAttribute('data-cat') === cat) {
          btn.className = 'quick-cat-btn px-2 py-1 rounded-lg text-xs bg-emerald-500/25 text-emerald-300 font-bold border border-emerald-500/40';
        } else {
          btn.className = 'quick-cat-btn px-2 py-1 rounded-lg text-xs text-slate-400 hover:text-white';
        }
      });
    }

    function setQuickExpPayer(payer) {
      triggerHaptic('light');
      currentQuickExpPayer = payer;
      const btnB = document.getElementById('quickExpPayerMember1');
      const btnE = document.getElementById('quickExpPayerMember2');
      if (payer === 'member1') {
        if (btnB) btnB.className = 'px-2 py-1 rounded-lg bg-blue-500/20 text-blue-300 border border-blue-500/30';
        if (btnE) btnE.className = 'px-2 py-1 rounded-lg text-slate-400 hover:text-white';
      } else {
        if (btnE) btnE.className = 'px-2 py-1 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/30';
        if (btnB) btnB.className = 'px-2 py-1 rounded-lg text-slate-400 hover:text-white';
      }
    }

    async function submitQuickExpense() {
      triggerHaptic('medium');
      const amountInput = document.getElementById('quickExpenseAmount');
      const titleInput = document.getElementById('quickExpenseTitle');
      const amount = (amountInput ? amountInput.value : '').trim();
      const title = (titleInput ? titleInput.value : '').trim();

      if (!amount || parseFloat(amount.replace(',', '.')) <= 0) {
        showToast('Lütfen geçerli bir tutar giriniz');
        if (amountInput) amountInput.focus();
        return;
      }

      try {
        const res = await fetch('api.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Arilar-PIN': currentPin },
          body: JSON.stringify({
            action: 'quick_expense',
            amount: amount,
            category: currentQuickExpCat,
            payer: currentQuickExpPayer,
            title: title
          })
        });
        const d = await res.json();
        if (d.success) {
          allFinance = d.finance;
          if (d.hive) {
            allHive = d.hive;
            renderHive();
          }
          if (amountInput) amountInput.value = '';
          if (titleInput) titleInput.value = '';
          renderFinance();
          updateDailyNarrative();
          showToast(`Harcama kaydedildi (${amount} ₺) +5 Enerji 💳✨`);
        } else {
          showToast(d.message || 'Hata oluştu');
        }
      } catch (e) {
        showToast('Bağlantı hatası');
      }
    }

    checkAuth();

    // ==========================================
    // 🐝 ANDROID & REALME 10 SISTEM GERI TUSU YONETIMI
    // ==========================================
    function getCurrentlyOpenModals() {
      const selectors = [
        '#taskDetailModal:not(.hidden)',
        '#eventModal:not(.hidden)',
        '#expenseModal:not(.hidden)',
        '#billModal:not(.hidden)',
        '#editVehicleModal:not(.hidden)',
        '#vehicleLogModal:not(.hidden)',
        '#warrantyModal:not(.hidden)',
        '#photoViewerModal:not(.hidden)',
        '#quickExpenseModal:not(.hidden)',
        '#movieDetailModal:not(.hidden)',
        '#addMovieModal:not(.hidden)',
        '#movieRateModal:not(.hidden)',
        '#weightModal:not(.hidden)',
        '#decisionModal:not(.hidden)',
        '#roomPeriodModal:not(.hidden)',
        '#hiveRewardsModal:not(.hidden)',
        '#hiveWheelModal:not(.hidden)'
      ];
      return Array.from(document.querySelectorAll(selectors.join(', ')));
    }

    if (typeof window !== 'undefined' && window.MutationObserver) {
      const modalObserver = new MutationObserver(() => {
        const open = getCurrentlyOpenModals();
        if (open.length > 0 && (!history.state || !history.state.arilarModal)) {
          history.pushState({ arilarModal: true }, '');
        }
      });

      document.querySelectorAll('.fixed[id$="Modal"], #photoViewerModal').forEach(el => {
        modalObserver.observe(el, { attributes: true, attributeFilter: ['class', 'style'] });
      });
    }

    window.addEventListener('popstate', () => {
      const open = getCurrentlyOpenModals();
      if (open.length > 0) {
        const top = open[open.length - 1];
        const closeBtn = top.querySelector('button[onclick*="close"], button[onclick*="Close"]');
        if (closeBtn) {
          closeBtn.click();
        } else {
          top.classList.add('hidden');
        }
      }
    });