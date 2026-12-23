(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const path = location.pathname.replace(/\/+$/, '') || '/';
  const query = new URLSearchParams(location.search);
  const campaignImages = [
    '/dist/assets/images/Rectangle 2220.jpg',
    '/dist/assets/images/Rectangle 2225.jpg',
    '/dist/assets/images/Rectangle 2225-1.jpg',
    '/dist/assets/images/Rectangle 2225-2.jpg',
    '/dist/assets/images/Rectangle 2225-3.jpg',
    '/dist/assets/images/Rectangle 2225-4.jpg'
  ];

  let auth = { user: null, csrfToken: null };
  let wallet = { balance: null, transactions: [] };
  let campaigns = [];
  let oauthConfigured = false;

  const money = value => new Intl.NumberFormat('id-ID', {
    style: 'currency', currency: 'IDR', maximumFractionDigits: 0
  }).format(Number(value || 0));

  const escapeText = value => String(value == null ? '' : value);
  const isSimulation = campaign => campaign && campaign.is_simulation === true;

  async function api(url, options = {}) {
    const headers = new Headers(options.headers || {});
    if (options.body && !headers.has('content-type')) headers.set('content-type', 'application/json');
    if (auth.csrfToken && options.method && options.method.toUpperCase() !== 'GET') {
      headers.set('x-csrf-token', auth.csrfToken);
    }
    const response = await fetch(url, {
      credentials: 'same-origin',
      cache: 'no-store',
      ...options,
      headers
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || ('Permintaan gagal (' + response.status + ').'));
    return payload;
  }

  function element(tag, className, text) {
    const item = document.createElement(tag);
    if (className) item.className = className;
    if (text !== undefined) item.textContent = text;
    return item;
  }

  function notice(main, message, tone = 'warning') {
    if (!main) return null;
    const box = element('div', 'bg-lime-200 rounded-lg p-5 my-5 text-sm', message);
    box.setAttribute('role', tone === 'error' ? 'alert' : 'status');
    box.style.border = tone === 'error' ? '1px solid #fecaca' : '1px solid #f0d48f';
    box.style.background = tone === 'error' ? '#fff1f2' : '#fffbeb';
    box.style.color = tone === 'error' ? '#991b1b' : '#785b16';
    main.prepend(box);
    return box;
  }

  function setText(node, value) {
    if (node) node.textContent = escapeText(value);
  }

  function isCampaignCard(node, type) {
    if (!node || !node.querySelector('img') || node.querySelectorAll('p').length < 5) return false;
    return type === 'link' ? node.tagName === 'A' : node.tagName === 'DIV';
  }

  function campaignCardSource(main) {
    const links = $$('a', main).filter(node => isCampaignCard(node, 'link'));
    if (links.length) {
      const group = links[0].parentElement;
      const cards = Array.from(group.children).filter(node => isCampaignCard(node, 'link'));
      if (cards.length) return { group, template: cards[0], type: 'link' };
    }
    const blocks = $$('div.flex', main).filter(node => isCampaignCard(node, 'block'));
    if (blocks.length) {
      const group = blocks[0].parentElement;
      const cards = Array.from(group.children).filter(node => isCampaignCard(node, 'block'));
      if (cards.length) return { group, template: cards[0], type: 'block' };
    }
    return null;
  }

  function updateCampaignCard(card, campaign, index, type) {
    const image = $('img', card);
    if (image) {
      image.src = campaignImages[index % campaignImages.length];
      image.alt = escapeText(campaign.title);
    }

    const paragraphs = $$('p', card);
    if (paragraphs[0]) {
      const checkIcon = $('svg', paragraphs[0]);
      paragraphs[0].replaceChildren(document.createTextNode('DonasiKita '));
      if (checkIcon) paragraphs[0].append(checkIcon);
    }
    setText(paragraphs[1], campaign.title);
    setText(paragraphs[2], isSimulation(campaign) ? 'Data simulasi · bukan donasi nyata' : 'Kampanye aktif');
    setText(paragraphs[3], 'Terkumpul');

    if (paragraphs[4]) {
      const values = $$('span', paragraphs[4]);
      if (values[0]) setText(values[0], money(campaign.collected_amount));
      if (values[1]) setText(values[1], ' / ' + money(campaign.target_amount));
      if (!values.length) setText(paragraphs[4], money(campaign.collected_amount) + ' / ' + money(campaign.target_amount));
    }

    const progress = $$('div', card).find(node =>
      (node.classList.contains('h-2') || node.classList.contains('h-2.5')) && node.firstElementChild
    );
    if (progress) {
      const target = Number(campaign.target_amount || 0);
      const collected = Number(campaign.collected_amount || 0);
      progress.firstElementChild.style.width = (target > 0 ? Math.min(100, collected / target * 100) : 0) + '%';
    }

    if (isSimulation(campaign)) {
      const badge = element('span', 'inline-flex rounded-full px-3 py-1 text-xs font-bold my-2', 'SIMULASI · DATA CONTOH');
      badge.style.background = '#fff0cd';
      badge.style.color = '#805900';
      badge.style.border = '1px solid #f0d48f';
      if (paragraphs[1]) paragraphs[1].before(badge);
    }

    const href = '/campaign/' + encodeURIComponent(campaign.slug);
    if (type === 'link') {
      card.href = href;
    } else {
      card.setAttribute('role', 'link');
      card.setAttribute('tabindex', '0');
      card.style.cursor = 'pointer';
      card.addEventListener('click', () => { location.href = href; });
      card.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          location.href = href;
        }
      });
    }
  }

  function renderCampaignList(main, filter = '') {
    const source = campaignCardSource(main);
    if (!source) return false;
    const list = filter
      ? campaigns.filter(campaign => String(campaign.category || '').toLowerCase().includes(filter.toLowerCase()))
      : campaigns;

    if (!list.length) {
      const empty = element('p', 'text-gray-500 text-sm py-6', filter
        ? 'Belum ada kampanye pada kategori ini.'
        : 'Kampanye belum dapat dimuat dari server.');
      source.group.replaceChildren(empty);
      return true;
    }

    const cards = list.map((campaign, index) => {
      const card = source.template.cloneNode(true);
      updateCampaignCard(card, campaign, index, source.type);
      return card;
    });
    source.group.replaceChildren(...cards);
    return true;
  }

  async function findCampaign(slug) {
    let campaign = campaigns.find(item => item.slug === slug);
    if (!slug) return campaign || campaigns.find(item => !isSimulation(item)) || null;
    try {
      const result = await api('/api/campaigns/' + encodeURIComponent(slug));
      if (result.campaign) campaign = result.campaign;
    } catch (_) {
      // Keep the server-fetched list entry when the detail request is unavailable.
    }
    return campaign || null;
  }

  function progressPercent(campaign) {
    const target = Number(campaign.target_amount || 0);
    return target > 0
      ? Math.min(100, Number(campaign.collected_amount || 0) / target * 100)
      : 0;
  }

  function updateCampaignDetail(main, campaign, story = false) {
    const title = $('h1', main);
    setText(title, campaign.title);

    const publisher = $$('p', main).find(node => /Yayasan Donasi Kita/.test(node.textContent));
    if (publisher) {
      const icon = $('svg', publisher);
      publisher.replaceChildren(document.createTextNode('DonasiKita '));
      if (icon) publisher.append(icon);
    }

    const image = $('img', main);
    if (image) {
      image.src = campaignImages[Math.max(0, campaigns.findIndex(item => item.slug === campaign.slug)) % campaignImages.length];
      image.alt = escapeText(campaign.title);
    }

    if (!story) {
      const amounts = $$('p', main).filter(node => /^Rp[\s.0-9]/.test(node.textContent.trim()));
      setText(amounts[0], money(campaign.collected_amount));
      setText(amounts[1], money(campaign.target_amount));

      const progress = $$('div', main).find(node =>
        node.classList.contains('bg-slate-200') && node.firstElementChild
      );
      if (progress) progress.firstElementChild.style.width = progressPercent(campaign) + '%';

      const description = $('p.my-3.text-gray-400.font-normal', main);
      if (description) setText(description, campaign.description || campaign.summary || 'Cerita kampanye belum tersedia.');
    } else {
      const paragraphs = $$('p', main);
      const storyParagraph = paragraphs.find(node => !/Yayasan Donasi Kita/.test(node.textContent));
      if (storyParagraph) setText(storyParagraph, campaign.description || campaign.summary || 'Cerita kampanye belum tersedia.');
    }

    const storyLink = $$('a', main).find(node => /Lihat Selengkapnya/i.test(node.textContent));
    if (storyLink) storyLink.href = '/campaign/' + encodeURIComponent(campaign.slug) + '/cerita';

    const donateLink = $$('a', main).find(node => /Donasi Sekarang/i.test(node.textContent));
    if (donateLink) {
      if (isSimulation(campaign)) {
        donateLink.removeAttribute('href');
        donateLink.setAttribute('aria-disabled', 'true');
        donateLink.style.opacity = '.45';
        donateLink.style.pointerEvents = 'none';
      } else {
        donateLink.href = '/donasi?slug=' + encodeURIComponent(campaign.slug);
      }
    }

    if (isSimulation(campaign)) {
      notice(main, 'SIMULASI · DATA CONTOH. Kampanye ini hanya untuk penilaian tampilan dan tidak menerima donasi. Database juga menolak transaksi untuk kampanye simulasi.');
    }
  }

  function hideUnverifiedDonorSections(main) {
    const sections = [
      ['Donatur', 'Daftar donatur belum tersedia dari backend. Informasi contoh pada paket ZIP tidak ditampilkan sebagai transaksi nyata.'],
      ['Doa Donatur', 'Ucapan dan doa donatur belum tersedia dari backend. Konten contoh pada paket ZIP disembunyikan.']
    ];
    for (const [headingText, message] of sections) {
      const heading = $('h2', main).find(node => node.textContent.trim() === headingText);
      if (!heading || !heading.parentElement) continue;
      const section = heading.parentElement;
      const note = element('p', 'text-sm text-gray-500 py-4', message);
      section.replaceChildren(heading, note);
    }
  }


  function renderDonorSections(main, donors) {
    const sections = [
      ['Donatur', donors || [], false],
      ['Doa Donatur', (donors || []).filter(item => String(item.message || '').trim()), true]
    ];
    for (const [headingText, items, messagesOnly] of sections) {
      const heading = $$('h2', main).find(node => node.textContent.trim() === headingText);
      if (!heading || !heading.parentElement) continue;
      const section = heading.parentElement;
      const rows = items.map(item => {
        const row = element('div', 'flex justify-between items-start gap-3 py-3 border-b border-gray-100');
        const details = element('div', 'min-w-0');
        const name = item.is_anonymous || !item.donor_name ? 'Donatur anonim' : item.donor_name;
        details.append(element('strong', 'text-sm text-gray-800', messagesOnly ? name : name));
        if (messagesOnly) details.append(element('p', 'text-sm text-gray-600 mt-1', item.message));
        else details.append(element('p', 'text-xs text-gray-500 mt-1', new Date(item.created_at).toLocaleString('id-ID')));
        row.append(details);
        if (!messagesOnly) row.append(element('strong', 'text-sm text-lime-700', money(item.amount)));
        return row;
      });
      const note = element('p', 'text-sm text-gray-500 py-4',
        rows.length ? '' : (messagesOnly ? 'Belum ada doa atau pesan dari donatur.' : 'Belum ada donasi terkonfirmasi.'));
      section.replaceChildren(heading);
      if (rows.length) rows.forEach(row => section.append(row));
      else section.append(note);
    }
  }

  function renderCampaignUpdates(main, updates) {
    const section = element('section', 'my-8 rounded-xl bg-white p-5');
    section.append(element('h2', 'text-lg font-bold text-gray-800 mb-4', 'Pembaruan kampanye'));
    if (!updates || !updates.length) {
      section.append(element('p', 'text-sm text-gray-500', 'Belum ada pembaruan dari pengelola kampanye.'));
    } else {
      updates.forEach(update => {
        const item = element('article', 'border-b border-gray-100 py-4');
        item.append(
          element('h3', 'font-semibold text-gray-800', update.title),
          element('p', 'text-sm text-gray-600 whitespace-pre-line mt-2', update.body),
          element('p', 'text-xs text-gray-400 mt-2', (update.author_name || 'Admin') + ' · ' + new Date(update.created_at).toLocaleString('id-ID'))
        );
        section.append(item);
      });
    }
    const mainNode = $('main', document);
    if (mainNode) mainNode.append(section);
  }
  async function campaignDetail(main, story = false) {
    const segments = path.split('/').filter(Boolean);
    const slug = segments[0] === 'campaign' ? decodeURIComponent(segments[1] || '') : query.get('slug') || '';
    const campaign = await findCampaign(slug);
    if (!campaign) {
      notice(main, 'Detail kampanye belum tersedia dari server. Data contoh pada ZIP tidak ditampilkan sebagai kampanye nyata.', 'error');
      return;
    }
    updateCampaignDetail(main, campaign, story);
    if (!story) {
      try {
        const result = await api('/api/campaigns/' + encodeURIComponent(campaign.slug) + '/donors');
        renderDonorSections(main, result.donors || []);
      } catch (_) {
        renderDonorSections(main, []);
      }
    } else {
      try {
        const result = await api('/api/campaigns/' + encodeURIComponent(campaign.slug) + '/updates');
        renderCampaignUpdates(main, result.updates || []);
      } catch (_) {
        renderCampaignUpdates(main, []);
      }
    }
  }

  function loginPage(main, register = false) {
    if (auth.user) {
      location.replace('/akun');
      return;
    }

    const title = $('h1', main);
    setText(title, register ? 'Bergabung dengan DonasiKita' : 'Masuk dengan Google');
    $$('input', main).forEach(input => {
      const wrapper = input.parentElement;
      input.disabled = true;
      input.hidden = true;
      if (wrapper) wrapper.hidden = true;
    });
    $$('a', main).filter(link => /Lupa Kata Sandi/i.test(link.textContent)).forEach(link => {
      if (link.parentElement) link.parentElement.hidden = true;
      link.hidden = true;
    });

    const googleButton = $$('button', main).find(button => /Sign With Google/i.test(button.textContent));
    const loginLink = $$('a', main).find(link => /Masuk Sekarang/i.test(link.textContent));

    const beginLogin = () => {
      if (oauthConfigured) location.href = '/auth/google';
      else notice(main, 'Google OAuth belum dikonfigurasi pada Worker. Login belum dapat diuji sampai kredensial OAuth tersedia.', 'error');
    };

    const primaryButton = $('button', main).find(button => /^(Masuk Sekarang|Daftar)$/i.test(button.textContent.trim()));
    if (primaryButton && primaryButton !== googleButton) {
      primaryButton.type = 'button';
      primaryButton.disabled = !oauthConfigured;
      primaryButton.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();
        beginLogin();
      });
    }

    if (googleButton) {
      googleButton.type = 'button';
      googleButton.disabled = !oauthConfigured;
      googleButton.addEventListener('click', beginLogin);
      if (!oauthConfigured) googleButton.setAttribute('aria-disabled', 'true');
    }
    if (loginLink) {
      loginLink.href = oauthConfigured ? '/auth/google' : '#oauth-not-configured';
      loginLink.addEventListener('click', event => {
        event.preventDefault();
        beginLogin();
      });
    }
    $$('a', main).filter(link => /Daftar Disini|Daftar$/i.test(link.textContent)).forEach(link => {
      link.href = '/daftar';
    });

    if (!oauthConfigured) {
      notice(main, 'Login menggunakan Google. Kredensial Google OAuth belum terkonfirmasi tersedia di konfigurasi Worker, sehingga tombol login dinonaktifkan.', 'error');
    }
  }

  function googleOnlyInfo(main) {
    $$('input,button', main).forEach(control => {
      control.disabled = true;
      control.hidden = true;
    });
    notice(main, 'DonasiKita menggunakan Google OAuth. Reset atau perubahan kata sandi tidak tersedia melalui aplikasi ini; kelola keamanan akun melalui akun Google.', 'warning');
  }

  function accountPage(main, edit = false) {
    if (!auth.user) {
      notice(main, 'Masuk dengan Google untuk melihat akun dan riwayat saldo.');
      return;
    }

    const user = auth.user;
    const profileView = path === '/profil' || path === '/profile.html';

    if (profileView) {
      const headings = $$('h2', main);
      for (let index = 0; index < headings.length - 1; index++) {
        const label = headings[index].textContent.trim().toLowerCase();
        if (label === 'nama lengkap') setText(headings[index + 1], user.display_name || 'Donatur');
        if (label === 'email') setText(headings[index + 1], user.email || '');
      }
    } else if (!edit) {
      setText($('h1', main), user.display_name || 'Akun Donatur');
      const firstPanel = $('main > div', main);
      if (firstPanel) {
        firstPanel.append(
          element('p', 'text-sm text-gray-700 mt-2', user.email || ''),
          element('p', 'text-xs font-semibold text-gray-600 mt-2', user.role === 'admin' ? 'ADMIN' : 'DONATUR')
        );
        if (user.role === 'admin') {
          const adminLink = element('a', 'inline-flex bg-white text-lime-700 rounded-full px-4 py-2 text-sm font-semibold mt-3', 'Panel Admin');
          adminLink.href = '/admin';
          firstPanel.append(adminLink);
        }
        const helpLink = element('a', 'inline-flex bg-white text-lime-700 rounded-full px-4 py-2 text-sm font-semibold mt-3 mr-2', 'Permintaan Bantuan Saya');
        helpLink.href = '/akun/permintaan-bantuan';
        firstPanel.append(helpLink);
        const goodsLink = element('a', 'inline-flex bg-white text-lime-700 rounded-full px-4 py-2 text-sm font-semibold mt-3', 'Donasi Barang Saya');
        goodsLink.href = '/akun/donasi-barang';
        firstPanel.append(goodsLink);
      }
    }

    if (edit) {
      const textInputs = $$('input[type="text"],input[type="email"]', main);
      if (textInputs[0]) textInputs[0].value = user.display_name || '';
      if (textInputs[1]) textInputs[1].value = user.email || '';
      $$('input[type="text"],input[type="email"],textarea', main).forEach(control => {
        control.readOnly = true;
      });
      const upload = $('input[type="file"]', main);
      if (upload) upload.disabled = true;
      notice(main, 'Profil dan email disinkronkan dari Google. Worker belum menyediakan endpoint untuk mengubah profil atau mengunggah foto.');
    }

    const editLink = $$('a', main).find(link => /Edit Profile/i.test(link.textContent));
    if (editLink) editLink.href = profileView ? '/profil/edit' : '/profil';

    const passwordLink = $$('a', main).find(link => /Ubah Kata Sandi/i.test(link.textContent));
    if (passwordLink) {
      passwordLink.removeAttribute('href');
      passwordLink.setAttribute('aria-disabled', 'true');
      passwordLink.style.opacity = '.55';
    }

    const logout = $$('a', main).find(link => /^Keluar$/i.test(link.textContent.trim()));
    if (logout) {
      logout.href = '#logout';
      logout.addEventListener('click', event => {
        event.preventDefault();
        const form = element('form');
        form.method = 'POST';
        form.action = '/logout';
        const csrf = element('input');
        csrf.type = 'hidden';
        csrf.name = 'csrf';
        csrf.value = auth.csrfToken || '';
        form.append(csrf);
        main.append(form);
        form.submit();
      });
    }
  }

  function donatePage(main) {
    if (!auth.user) {
      notice(main, 'Masuk dengan Google sebelum membuat donasi.');
      const link = element('a', 'bg-lime-400 rounded-full p-3 inline-flex text-white font-semibold', 'Masuk dengan Google');
      link.href = '/login';
      main.prepend(link);
      return;
    }

    const slug = query.get('slug') || '';
    const campaign = campaigns.find(item => item.slug === slug);
    if (!campaign) {
      notice(main, 'Pilih kampanye aktif dari halaman detail. Data kampanye contoh pada ZIP tidak digunakan sebagai transaksi.');
      return;
    }
    if (isSimulation(campaign)) {
      notice(main, 'SIMULASI · DATA CONTOH. Kampanye simulasi tidak dapat menerima donasi. Database juga menolak transaksi simulasi.');
      $$('a,button,input', main).forEach(control => { control.disabled = true; });
      return;
    }

    const heading = $('h1', main);
    if (heading) setText(heading, 'Donasi untuk ' + campaign.title);

    const radios = $$('input[type="radio"][name="donasi"]', main);
    radios.forEach(radio => {
      const label = $('label[for="' + CSS.escape(radio.id) + '"]', main);
      const amount = label ? Number(label.textContent.replace(/\D/g, '')) : 0;
      radio.value = String(amount);
    });

    const custom = $$('input[type="text"]', main)[0];
    if (custom) {
      custom.type = 'number';
      custom.name = 'amount_custom';
      custom.min = '1000';
      custom.max = '100000000';
      custom.step = '1000';
      custom.placeholder = 'Nominal minimal Rp1.000';
      custom.setAttribute('aria-label', 'Nominal donasi lainnya');
    }

    const balance = element('div', 'bg-lime-100 rounded-xl p-5 my-5');
    balance.append(
      element('p', 'text-xs text-gray-600', 'SALDO TERSEDIA'),
      element('strong', 'text-xl text-gray-800', wallet.balance === null ? 'Saldo belum dapat dimuat' : money(wallet.balance))
    );
    const firstContent = $('main > div', main);
    if (firstContent) firstContent.insertBefore(balance, firstContent.children[1] || null);

    const action = $$('a', main).find(link => /Kirim Donasi/i.test(link.textContent));
    if (action) {
      action.href = '#konfirmasi-donasi';
      action.addEventListener('click', event => {
        event.preventDefault();
        const selected = $('input[name="donasi"]:checked', main);
        const customAmount = custom ? Number(custom.value) : 0;
        const amount = selected ? Number(selected.value) : customAmount;
        if (!Number.isSafeInteger(amount) || amount < 1000 || amount > 100000000) {
          notice(main, 'Nominal donasi harus Rp1.000 sampai Rp100.000.000.', 'error');
          return;
        }
        const target = new URL('/konfirmasi-donasi', location.origin);
        target.searchParams.set('slug', campaign.slug);
        target.searchParams.set('amount', String(amount));
        location.href = target.toString();
      });
    }
  }

  async function confirmDonation(main) {
    if (!auth.user) {
      notice(main, 'Masuk dengan Google sebelum mengonfirmasi donasi.');
      return;
    }

    const slug = query.get('slug') || '';
    const campaign = await findCampaign(slug);
    const amount = Number(query.get('amount') || 0);
    if (!campaign || isSimulation(campaign)) {
      notice(main, 'Kampanye tidak ditemukan atau merupakan data simulasi. Transaksi tidak dapat diproses.', 'error');
      return;
    }
    if (!Number.isSafeInteger(amount) || amount < 1000 || amount > 100000000) {
      notice(main, 'Nominal donasi tidak valid. Kembali ke halaman donasi.', 'error');
      return;
    }

    const headings = $$('h1', main);
    if (headings.length > 1) setText(headings[1], money(amount));
    const title = headings[0];
    if (title) setText(title, 'Konfirmasi donasi');

    const identityFields = $$('input[type="text"],input[type="email"],input[type="tel"]', main);
    identityFields.forEach(input => {
      const wrapper = input.parentElement && input.parentElement.parentElement;
      if (wrapper) wrapper.hidden = true;
      else input.hidden = true;
    });

    const balance = element('div', 'bg-lime-100 rounded-xl p-5 my-5');
    balance.append(
      element('p', 'text-xs text-gray-600', campaign.title),
      element('strong', 'text-xl text-gray-800', money(amount)),
      element('p', 'text-sm text-gray-600 mt-2', 'Saldo tersedia: ' + (wallet.balance === null ? 'belum dimuat' : money(wallet.balance)))
    );
    main.prepend(balance);

    const checks = $$('input[type="checkbox"]', main);
    const anonymous = checks[0] || null;
    const terms = checks.length > 1 ? checks[checks.length - 1] : null;
    const message = $('textarea', main);
    const confirmLink = $$('a', main).find(link => /Konfirmasi/i.test(link.textContent));

    const sendDonation = async event => {
      event.preventDefault();
      if (terms && !terms.checked) {
        notice(main, 'Setujui syarat dan ketentuan sebelum melanjutkan.', 'error');
        return;
      }
      if (wallet.balance !== null && amount > Number(wallet.balance)) {
        notice(main, 'Saldo tidak mencukupi untuk nominal donasi ini.', 'error');
        return;
      }

      const button = $('button', confirmLink || main);
      if (button) {
        button.disabled = true;
        button.textContent = 'Memproses donasi…';
      }
      try {
        const result = await api('/api/donations', {
          method: 'POST',
          headers: { 'idempotency-key': crypto.randomUUID() },
          body: JSON.stringify({
            slug: campaign.slug,
            amount,
            message: message ? message.value.slice(0, 1000) : '',
            anonymous: !!(anonymous && anonymous.checked)
          })
        });
        location.href = '/donasi/berhasil?id=' + encodeURIComponent(result.id || '');
      } catch (error) {
        notice(main, error.message, 'error');
        if (button) {
          button.disabled = false;
          button.textContent = 'Konfirmasi';
        }
      }
    };

    if (confirmLink) confirmLink.addEventListener('click', sendDonation, true);
    else {
      const button = $$('button', main).find(item => /Konfirmasi/i.test(item.textContent));
      if (button) button.addEventListener('click', sendDonation);
    }
  }

  function walletPage(main) {
    if (!auth.user) {
      notice(main, 'Masuk dengan Google untuk melihat saldo dan riwayat transaksi.');
      return;
    }

    const holder = $('div.min-h-screen.px-10.overflow-y-auto', main);
    if (!holder) {
      notice(main, 'Struktur riwayat pada halaman ZIP tidak ditemukan.', 'error');
      return;
    }

    const sampleRows = Array.from(holder.children).filter(node =>
      node.tagName === 'DIV' && node.classList.contains('flex') && node.querySelectorAll('p').length >= 3
    );
    const template = sampleRows[0] || null;
    const rows = Array.isArray(wallet.transactions) ? wallet.transactions : [];
    const summary = element('div', 'bg-lime-100 rounded-xl p-5 my-5');
    summary.append(
      element('p', 'text-xs text-gray-600', 'SALDO TERSEDIA'),
      element('strong', 'text-2xl text-gray-800', wallet.balance === null ? 'Saldo belum dapat dimuat' : money(wallet.balance))
    );

    const rendered = [summary];
    if (template && rows.length) {
      rows.forEach(transaction => {
        const row = template.cloneNode(true);
        const paragraphs = $$('p', row);
        setText(paragraphs[0], 'DonasiKita');
        setText(paragraphs[1], transaction.note || transaction.entry_type || 'Transaksi saldo');
        const prefix = transaction.direction === 'CREDIT' ? '+' : '−';
        setText(paragraphs[2], (transaction.created_at || '') + ' · ' + prefix + money(transaction.amount));
        rendered.push(row);
      });
    } else {
      rendered.push(element('p', 'text-gray-500 text-sm py-6', 'Belum ada transaksi pada akun ini.'));
    }
    holder.replaceChildren(...rendered);
  }

  async function receiptPage(main) {
    if (!auth.user) {
      notice(main, 'Masuk dengan Google untuk memeriksa status transaksi.', 'error');
      return;
    }
    const id = query.get('id') || '';
    const validId = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
    if (!validId) {
      setText($('h1', main), 'Status donasi belum terverifikasi');
      $$('h1', main).slice(1).forEach(heading => setText(heading, 'Tidak ada referensi transaksi yang dapat diverifikasi.'));
      $$('svg', main).forEach(icon => { icon.hidden = true; });
      notice(main, 'Halaman ini tidak mengonfirmasi pembayaran. Status hanya dinyatakan berhasil setelah receipt diverifikasi oleh Worker.', 'error');
      return;
    }

    try {
      const result = await api('/api/donations/' + encodeURIComponent(id));
      const donation = result.donation;
      if (!donation || donation.status !== 'CONFIRMED') throw new Error('Transaksi belum ditemukan atau belum terkonfirmasi pada akun ini.');
      const headings = $$('h1', main);
      setText(headings[0], 'Donasi berhasil dicatat');
      if (headings[1]) setText(headings[1], 'Donasi Kamu Sudah Kami Terima');
      const finish = $$('a', main).find(link => /Selesai/i.test(link.textContent));
      if (finish) finish.href = '/riwayat';
      const summary = element('div', 'bg-white rounded-xl p-5 my-5 text-gray-800');
      summary.append(
        element('p', 'text-sm', 'Referensi: ' + donation.id),
        element('p', 'text-sm', 'Nominal: ' + money(donation.amount)),
        element('p', 'text-sm', 'Status: ' + donation.status),
        element('p', 'text-sm', 'Waktu: ' + (donation.created_at || ''))
      );
      main.append(summary);
    } catch (error) {
      setText($('h1', main), 'Status donasi belum terverifikasi');
      $$('h1', main).slice(1).forEach(heading => setText(heading, 'Transaksi belum dapat dikonfirmasi.'));
      $$('svg', main).forEach(icon => { icon.hidden = true; });
      notice(main, error.message, 'error');
    }
  }

  function topupPage(main) {
    const headings = $('h1', main);
    if (headings[0]) setText(headings[0], 'Top-up belum aktif');
    if (headings[1]) setText(headings[1], 'Dipayuk belum tersedia');
    $$('button,input,select', main).forEach(control => { control.disabled = true; });
    $$('a', main).filter(link => /Konfirmasi|Bayar|Top ?up/i.test(link.textContent)).forEach(link => {
      link.removeAttribute('href');
      link.setAttribute('aria-disabled', 'true');
      link.style.pointerEvents = 'none';
    });
    notice(main, 'Top-up Dipayuk belum aktif. Halaman ini hanya tampilan referensi; tidak ada invoice atau pembayaran yang dibuat.');
  }

  async function run() {
    const main = $('main');
    if (!main) return;


    const nav = $('header nav') || $('nav');
    if (nav && !$$('a',nav).some(link => link.getAttribute('href') === '/bantuan')) {
      const helpLink = element('a', 'text-sm font-semibold text-gray-700', 'Permintaan Bantuan');
      helpLink.href = '/bantuan';
      nav.append(helpLink);
      const goodsLink = element('a', 'text-sm font-semibold text-gray-700', 'Donasi Barang');
      goodsLink.href = '/donasi-barang';
      nav.append(goodsLink);
    }

    try {
      const session = await api('/api/session');
      auth = { user: session.user || null, csrfToken: session.csrfToken || null };
    } catch (_) {
      auth = { user: null, csrfToken: null };
    }

    const wantsCampaigns = path === '/' || path === '/index.html' ||
      path.includes('/campaign/') || path === '/detail_post.html' ||
      path === '/cerita.html' || path === '/kategori/kemanusiaan' ||
      path === '/kategori_kemanusiaan.html' || path === '/donasi' ||
      path === '/donasi.html' || path === '/konfirmasi-donasi' ||
      path === '/konfirmasi_donasi.html';

    if (wantsCampaigns) {
      try {
        const result = await api('/api/campaigns');
        campaigns = Array.isArray(result.campaigns) ? result.campaigns : [];
      } catch (_) {
        campaigns = [];
      }
    }

    if (auth.user && (path === '/wallet' || path === '/riwayat' || path === '/riwayat.html' ||
      path === '/donasi' || path === '/donasi.html' || path === '/konfirmasi-donasi' ||
      path === '/konfirmasi_donasi.html')) {
      try {
        wallet = await api('/api/wallet');
      } catch (_) {
        wallet = { balance: null, transactions: [] };
      }
    }

    const isLogin = path === '/login' || path === '/login.html' || path === '/daftar' || path === '/daftar.html';
    if (isLogin) {
      try {
        const health = await api('/api/health');
        oauthConfigured = health.googleOAuthConfigured === true;
      } catch (_) {
        oauthConfigured = false;
      }
      return loginPage(main, path === '/daftar' || path === '/daftar.html');
    }

    if (path === '/' || path === '/index.html') {
      renderCampaignList(main);
      return;
    }
    if (path === '/kategori/kemanusiaan' || path === '/kategori_kemanusiaan.html') {
      renderCampaignList(main, 'kemanusiaan');
      return;
    }
    if (path.startsWith('/campaign/') || path === '/detail_post.html') {
      return campaignDetail(main, false);
    }
    if (path === '/cerita.html' || /\/campaign\/[^/]+\/cerita$/.test(path)) {
      return campaignDetail(main, true);
    }
    if (path === '/donasi' || path === '/donasi.html') return donatePage(main);
    if (path === '/konfirmasi-donasi' || path === '/konfirmasi_donasi.html') return confirmDonation(main);
    if (path === '/wallet' || path === '/riwayat' || path === '/riwayat.html') return walletPage(main);
    if (path === '/akun' || path === '/akun.html' || path === '/before_login.html') return accountPage(main, false);
    if (path === '/profil' || path === '/profile.html') return accountPage(main, false);
    if (path === '/profil/edit' || path === '/edit_profile.html') return accountPage(main, true);
    if (path === '/pembayaran' || path === '/pembayaran.html' || path === '/topup') return topupPage(main);
    if (path === '/donasi/berhasil' || path === '/pembayaran/berhasil' || path === '/pembayaran_berhasil.html') return receiptPage(main);
    if (path === '/lupa-katasandi' || path === '/lupa_katasandi.html' ||
      path === '/ubah-katasandi' || path === '/ubah_katasandi.html' ||
      path === '/ubah_katasandi2.html') return googleOnlyInfo(main);
    // FAQ, Tentang, dan Syarat Ketentuan tetap memakai konten statis dari ZIP.
  }

  document.addEventListener('DOMContentLoaded', () => {
    run().catch(error => {
      const main = $('main');
      notice(main, error.message || 'Halaman belum dapat dimuat.', 'error');
    });
  });
})();