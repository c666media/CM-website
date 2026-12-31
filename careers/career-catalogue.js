(function () {
  'use strict';

  var API = 'https://script.google.com/macros/s/AKfycbwN2yoH-MHqysBi1cJEYj_f1iKbkYgCDHmMvCkzgttRS0uDkLGopfIhR6oPuwZlhqDecQ/exec';
  var root = document.querySelector('main[data-category]');

  if (!root) {
    console.error('[Corceptive Careers] Missing main[data-category] container.');
    return;
  }

  var type = root.getAttribute('data-category');
  var list = document.getElementById('listings');
  var info = document.getElementById('listing-info');

  if (!list || !info) {
    console.error('[Corceptive Careers] Catalogue containers missing.', {
      type: type,
      listingsContainerFound: !!list,
      infoContainerFound: !!info
    });
    if (info) info.textContent = 'Catalogue layout error — please contact our team.';
    if (list) list.innerHTML = '<div class="empty"><h2>Catalogue layout error.</h2><p>Please contact our team for assistance.</p></div>';
    return;
  }

  var menu = document.querySelector('.menu');
  var nav = document.querySelector('.navlinks');

  if (menu && nav) {
    menu.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      menu.setAttribute('aria-expanded', String(open));
      menu.textContent = open ? 'Close' : 'Menu';
    });
    nav.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () {
        nav.classList.remove('open');
        menu.setAttribute('aria-expanded', 'false');
        menu.textContent = 'Menu';
      });
    });
  }

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (character) {
      return {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
      }[character];
    });
  }

  function showEmpty() {
    info.textContent = '0 published opportunities';
    list.innerHTML = '<div class="empty"><div class="empty-mark">✧</div><h2>New opportunities are on the way.</h2><p>There are no published listings in this category at the moment. Check back soon or contact our team with your area of interest.</p><a class="btn" href="/contact/">Contact our team ↗</a></div>';
  }

  function showError(message) {
    info.textContent = 'Listings temporarily unavailable';
    list.innerHTML = '<div class="empty"><div class="empty-mark">!</div><h2>We couldn’t load the opportunities.</h2><p>' + esc(message || 'Please refresh the page shortly. You can also contact our team for assistance.') + '</p><a class="btn" href="/contact/">Contact our team ↗</a></div>';
  }

  function programmeFee(item) {
    if (type === 'early-career') return '';
    var amount = Number(item.programme_fee), currency = String(item.currency || '').trim().toUpperCase();
    if (!(amount > 0) || !Number.isFinite(amount) || !/^[A-Z]{3}$/.test(currency)) return '';
    try { return new Intl.NumberFormat('en', {style:'currency',currency:currency,currencyDisplay:'code'}).format(amount) + ' (taxes included; no additional charges)'; } catch (_) { return ''; }
  }

  function chips(item) {
    var keys = type === 'internships'
      ? ['duration', 'work_mode', 'location']
      : type === 'projects'
        ? ['project_type', 'duration', 'work_mode', 'location']
        : ['employer', 'employment_type', 'location'];

    return keys.map(function (key) {
      return item[key];
    }).filter(function (value) {
      return value !== undefined && value !== null && String(value).trim() !== '';
    }).slice(0, 4);
  }

  // Social preview lookup must never block the live catalogue.
  var shareIds = new Set();
  function detailURL(id) {
    return '/careers/opportunity/' + (shareIds.has(id)
      ? encodeURIComponent(type) + '/' + encodeURIComponent(id) + '/'
      : '?type=' + encodeURIComponent(type) + '&id=' + encodeURIComponent(id));
  }
  fetch('/careers/opportunity/share-index.json', {cache:'no-cache'})
    .then(function(r){ return r.ok ? r.json() : {}; })
    .then(function(data){
      shareIds = new Set(Array.isArray(data[type]) ? data[type] : []);
      if (allItems !== null) updateCardLinks();
    }).catch(function(){});
  function card(item) {
    var id = item.listing_id || item.slug || '';
    var title = item.title || 'Opportunity';
    var description = item.short_description || 'View the full listing for more information.';
    var status = item.effective_status || 'Open';
    var tags = chips(item);
    var fee = programmeFee(item);
    if (fee) tags.push('Programme fee: ' + fee);

    return '<article class="listing" data-listing-id="' + esc(id) + '"><div class="listing-top"><span class="status">' + esc(status) +
      '</span></div><h2>' + esc(title) + '</h2><p>' + esc(description) +
      '</p><div class="chips">' + tags.map(function (tag) {
        return '<span>' + esc(tag) + '</span>';
      }).join('') + '</div><a class="listing-link" href="' + esc(detailURL(id)) +
      '">View opportunity <b>↗</b></a></article>';
}


  // Keep the full published feed searchable, but render only the requested batch.
  var PAGE_SIZE = 15;
  var search = root.querySelector('#career-search');
  var clear = root.querySelector('#career-search-clear');
  var pager = document.createElement('div');
  pager.className = 'career-pagination';
  pager.hidden = true;
  var more = document.createElement('a');
  more.className = 'btn career-load-more';
  more.textContent = 'Load more';
  more.setAttribute('aria-controls', 'listings');
  pager.appendChild(more);
  list.insertAdjacentElement('afterend', pager);

  var allItems = null;
  var matching = [];
  var shown = 0;
  var offset = 0;
  var activeTerms = [];
  var requested = new URL(window.location.href).searchParams.get('page');
  var initialPage = /^[1-9]\d*$/.test(requested || '') && Number.isSafeInteger(Number(requested))
    ? Number(requested) : 1;

  function pageURL(page) {
    var url = new URL(window.location.href);
    url.searchParams.delete('page');
    if (page > 1) url.searchParams.set('page', String(page));
    url.hash = '';
    return url.pathname + url.search;
  }

  function setCanonical(page) {
    var canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) return;
    var url = new URL(canonical.href);
    url.searchParams.delete('page');
    if (page > 1) url.searchParams.set('page', String(page));
    canonical.href = url.href;
  }

  function normalize(value) {
    return String(value == null ? '' : value).normalize('NFKC').toLowerCase();
  }

  function updateCardLinks() {
    list.querySelectorAll('.listing[data-listing-id]').forEach(function (article) {
      var link = article.querySelector('.listing-link');
      if (link) link.href = detailURL(article.getAttribute('data-listing-id'));
    });
  }

  function updatePagination() {
    var total = matching.length;
    var first = total ? offset + 1 : 0;
    var last = Math.min(offset + shown, total);
    info.textContent = 'Showing ' + (first === 1 ? last : first + '–' + last) +
      ' of ' + total + ' ' + (total === 1 ? 'opportunity' : 'opportunities') +
      (activeTerms.length ? ' found (' + allItems.length + ' published)' : '');
    pager.hidden = last >= total;
    if (!pager.hidden) {
      // A regular href lets crawlers and non-intercepted navigation reach the next batch.
      more.href = pageURL(Math.floor(last / PAGE_SIZE) + 1);
    } else {
      more.removeAttribute('href');
    }
  }

  function appendBatch() {
    var next = matching.slice(offset + shown, offset + shown + PAGE_SIZE);
    if (!next.length) return;
    list.insertAdjacentHTML('beforeend', next.map(card).join(''));
    shown += next.length;
    updatePagination();
  }

  function renderResults(useRequestedPage) {
    if (allItems === null) return;
    activeTerms = normalize(search ? search.value : '').trim().split(/[\s,]+/).filter(Boolean);
    if (clear) clear.hidden = !search.value;
    if (!allItems.length) {
      pager.hidden = true;
      showEmpty();
      return;
    }
    matching = allItems.filter(function (item) {
      var title = normalize(item.title || 'Opportunity');
      return activeTerms.every(function (term) { return title.indexOf(term) !== -1; });
    });
    var page = useRequestedPage && !activeTerms.length
      ? Math.min(initialPage, Math.max(1, Math.ceil(matching.length / PAGE_SIZE))) : 1;
    offset = (page - 1) * PAGE_SIZE;
    shown = 0;
    if (useRequestedPage) setCanonical(page);
    if (!matching.length) {
      pager.hidden = true;
      info.textContent = '0 of ' + allItems.length + ' opportunities found';
      list.innerHTML = '<div class="empty"><div class="empty-mark" aria-hidden="true">⌕</div><h2>No matching opportunities.</h2><p>Try a different keyword or clear your search to view all listings.</p><button type="button" class="btn career-search-reset">Clear search</button></div>';
      return;
    }
    list.innerHTML = '';
    appendBatch();
  }

  more.addEventListener('click', function (event) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    appendBatch();
    if (pager.hidden) {
      var lastCard = list.querySelector('.listing:last-child .listing-link');
      if (lastCard) lastCard.focus({preventScroll: true});
    }
  });

  function resetSearch() {
    if (!search) return;
    search.value = '';
    renderResults(false);
    search.focus();
  }

  if (search) {
    search.addEventListener('input', function () { renderResults(false); });
    search.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && search.value) {
        event.preventDefault();
        resetSearch();
      }
    });
    if (clear) clear.addEventListener('click', resetSearch);
    list.addEventListener('click', function (event) {
      if (event.target.closest('.career-search-reset')) resetSearch();
    });
  }

  function load() {
    var callback = 'cmCareerCatalogueCallback';
    var script = document.createElement('script');
    var finished = false;
    var timer = window.setTimeout(function () {
      fail('The listings feed did not respond within 15 seconds.');
    }, 15000);

    function cleanup() {
      window.clearTimeout(timer);
      script.onerror = null;
      script.onload = null;
      if (script.parentNode) script.parentNode.removeChild(script);
      try {
        delete window[callback];
      } catch (error) {
        window[callback] = undefined;
      }
    }

    function fail(message) {
      if (finished) return;
      finished = true;
      cleanup();
      console.error('[Corceptive Careers] Catalogue request failed:', message);
      showError(message);
    }

    window[callback] = function (response) {
      if (finished) return;
      finished = true;
      cleanup();

      if (!response || response.ok !== true || !Array.isArray(response.items)) {
        console.error('[Corceptive Careers] Unexpected API response:', response);
        showError('The listings feed returned an unexpected response.');
        return;
      }

      allItems = response.items.slice();
      if (search) search.disabled = false;
      renderResults(true);
      console.info('[Corceptive Careers] Loaded ' + response.items.length + ' ' + type + ' listing(s).');
    };

    script.onerror = function () {
      fail('The browser could not load the Google Apps Script listings feed. Check browser extensions or network filtering.');
    };

    script.src = API + '?action=list&type=' + encodeURIComponent(type) +
      '&callback=' + encodeURIComponent(callback) + '&_=' + Date.now();

    document.head.appendChild(script);
  }

  load();
})();
