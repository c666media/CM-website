
(function () {
    'use strict';

    const API = 'https://script.google.com/macros/s/AKfycbyPtm1-TEtu-lGDF0cVdtGV5vmeoqQQ3UovxUKesXyxMraLj8G0v4R2N7LKoV0CUClTAQ/exec';

    const BASE = '/mind-to-market/';

    const categories = {
        'The Human Mind': 'human',
        'Perception Engineering': 'perception',
        'The Business of Desire': 'desire',
        'Cultural Currents': 'culture',
        'Market Signals': 'market',
        'The Attention Economy': 'attention'
    };

    function escapeHTML(value) {
        return String(value ?? '').replace(/[&<>"']/g, c => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        })[c]);
    }

    function safeImage(value) {
        if (!value) return '';

        try {
            const url = new URL(value, location.origin);
            return url.protocol === 'https:' ? url.href : '';
        } catch {
            return '';
        }
    }

    let shareSlugs = new Set();
    function refreshShareIndex() {
        return fetch(BASE + 'article/share-index.json', {cache:'no-store'})
            .then(r => r.ok ? r.json() : null)
            .then(rows => { if (Array.isArray(rows)) shareSlugs = new Set(rows); })
            .catch(()=>{});
    }
    const shareReady = refreshShareIndex();
    function articleURL(item) {
        return BASE + 'article/' + (shareSlugs.has(item.slug)
            ? encodeURIComponent(item.slug) + '/' : '?slug=' + encodeURIComponent(item.slug));
    }

    function loadAPI(params, success, failure) {

        const callback = 'cmMindToMarket_' + Date.now();
        const script = document.createElement('script');
        let finished = false;

        const timer = setTimeout(() => {
            finish(null);
        }, 15000);

        function finish(data) {
            if (finished) return;
            finished = true;

            clearTimeout(timer);
            script.remove();
            window[callback] = function () {};

            if (data && data.ok === true) {
                success(data);
            } else {
                failure();
            }
        }

        window[callback] = finish;

        script.onerror = () => finish(null);

        const query = new URLSearchParams({
            ...params,
            callback: callback,
            _: Date.now()
        });

        script.src = API + '?' + query.toString();
        document.head.appendChild(script);
    }

    function imageHTML(item) {

        const image = safeImage(item.image_url);

        return image
            ? '<img class="cms-cover" src="' +
              escapeHTML(image) +
              '" alt="' +
              escapeHTML(item.title) +
              '" loading="lazy">'
            : '';
    }

    function meta(item) {
        return escapeHTML(item.category) +
            ' · ' +
            escapeHTML(item.reading_time || 1) +
            ' min read';
    }

    function renderFeatured(item) {

        const section =
            document.querySelector('.featured-section');

        const card =
            document.querySelector('.featured-card');

        if (!section || !card) return;

        if (!item) {
            section.hidden = true;
            return;
        }

        section.hidden = false;

        card.innerHTML = `
            <div class="featured-art ${
                safeImage(item.image_url) ? 'has-cover' : ''
            }">
                ${imageHTML(item)}
            </div>

            <div class="featured-copy">

                <div class="meta">${meta(item)}</div>

                <h3>${escapeHTML(item.title)}</h3>

                <p>${escapeHTML(item.excerpt)}</p>

                <a class="read-link"
                   href="${articleURL(item)}">
                    Read the perspective &rarr;
                </a>

            </div>
        `;
    }

    function renderCard(item) {

        const category = categories[item.category] || 'other';

        return `
            <article class="article-card"
                     data-category="${category}">

                <div class="article-art ${
                    safeImage(item.image_url) ? 'has-cover' : ''
                }">
                    ${imageHTML(item)}
                </div>

                <div class="article-body">

                    <div class="meta">${meta(item)}</div>

                    <h3>${escapeHTML(item.title)}</h3>

                    <p>${escapeHTML(item.excerpt)}</p>

                    <a class="read-link"
                       href="${articleURL(item)}">
                        Read insight &rarr;
                    </a>

                </div>

            </article>
        `;
    }

    function initialiseCatalogue() {
        const grid = document.querySelector('.article-grid');
        if (!grid) return;
        const filters = document.querySelectorAll('.filters .filter[data-filter]');
        const featuredSection = document.querySelector('.featured-section');
        const count = document.getElementById('mtm-count');
        const more = document.getElementById('mtm-more');
        const controls = document.getElementById('mtm-controls');
        const mobile = window.matchMedia('(max-width: 760px)');
        const batch = () => mobile.matches ? 9 : 18;
        let items = [], featured = null, selected = 'all', limit = batch(), ready = false;
        if (featuredSection) featuredSection.hidden = true;
        grid.innerHTML = '<p class="cms-message">Loading perspectives...</p>';

        function dateValue(item) {
            const d = Date.parse(item.publish_date || '');
            return Number.isFinite(d) ? d : -Infinity;
        }
        function pool() {
            return [...new Map([featured, ...items].filter(x => x && x.slug).map(x => [x.slug, x])).values()]
                .sort((a,b) => dateValue(b) - dateValue(a));
        }
        function matches(item) {
            return selected === 'all' || categories[item.category] === selected;
        }
        function filtered() {
            // The editorial feature is independent of category filters.
            // Filters apply only to the article grid; avoid duplicating the feature.
            if (featuredSection) featuredSection.hidden = !featured;
            return pool().filter(item => matches(item) && (!featured || item.slug !== featured.slug));
        }
        function applyFilter(append = false) {
            if (!ready) return;
            const results = filtered();
            const shown = results.slice(0,limit);
            const previous = append ? grid.querySelectorAll('.article-card').length : 0;
            if (!shown.length) {
                grid.innerHTML = '<p class="cms-message">No matching perspectives. Try a different category.</p>';
            } else if (append && previous > 0 && previous <= shown.length) {
                grid.insertAdjacentHTML('beforeend',shown.slice(previous).map(renderCard).join(''));
            } else {
                grid.innerHTML = shown.map(renderCard).join('');
            }
            count.textContent = shown.length ? 'Showing 1–' + shown.length + ' of ' + results.length + ' articles' : '0 articles';
            more.hidden = shown.length >= results.length;
            if (append && more.hidden) count.focus({preventScroll:true});
        }
        function reset() { limit = batch(); applyFilter(); }
        filters.forEach(button => {
            button.addEventListener('click', () => {
                filters.forEach(filter => {
                    filter.classList.toggle('active',filter === button);
                    filter.setAttribute('aria-pressed',String(filter === button));
                });
                selected = button.dataset.filter;
                reset();
            });
        });
        more.addEventListener('click',() => { limit += batch(); applyFilter(true); });
        const resize = () => { if (ready) reset(); };
        if (mobile.addEventListener) mobile.addEventListener('change',resize);
        else mobile.addListener(resize);
        loadAPI({action:'list'},async response => {
            await shareReady;
            items = Array.isArray(response.items) ? response.items : [];
            featured = response.featured || null;
            renderFeatured(featured);
            ready = true;
            controls.hidden = false;
            reset();
        },() => {
            grid.innerHTML = '<p class="cms-message">Unable to load articles. Please refresh the page.</p>';
        });
    }



/* ARTICLE MARKDOWN RENDERER */

function formatInline(text) {

    const fragment = document.createDocumentFragment();

    const pattern =
        /\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*/g;

    let previous = 0;
    let match;

    while ((match = pattern.exec(text)) !== null) {

        fragment.appendChild(
            document.createTextNode(
                text.slice(previous, match.index)
            )
        );

        if (match[1] !== undefined) {

            try {

                const url = new URL(match[2]);

                if (
                    url.protocol !== 'https:' &&
                    url.protocol !== 'http:'
                ) {
                    throw new Error('Invalid URL');
                }

                const link = document.createElement('a');

                link.href = url.href;
                link.textContent = match[1];
                link.target = '_blank';
                link.rel = 'noopener noreferrer';

                fragment.appendChild(link);

            } catch (error) {

                fragment.appendChild(
                    document.createTextNode(match[0])
                );

            }

        } else {

            const element = document.createElement(
                match[3] !== undefined ? 'strong' : 'em'
            );

            element.textContent =
                match[3] !== undefined
                    ? match[3]
                    : match[4];

            fragment.appendChild(element);

        }

        previous = pattern.lastIndex;

    }

    fragment.appendChild(
        document.createTextNode(text.slice(previous))
    );

    return fragment;

}


function renderArticleContent(text, root, title) {

    const nl = String.fromCharCode(10);

    const lines = String(text || '')
        .replace(/\r/g, '')
        .replace(/<br\s*\/?>/gi, nl)
        .split(nl);

    root.replaceChildren();

    let currentList = null;
    let currentParagraph = null;
    let firstContent = true;

    lines.forEach(function(rawLine) {

        const line = rawLine.trim();

        if (!line) {

            currentList = null;
            currentParagraph = null;

            return;

        }

        /* Avoid repeating the article title */

        if (firstContent) {

            firstContent = false;

            if (
                line.startsWith('# ') &&
                line.slice(2).trim().toLowerCase() ===
                String(title || '').trim().toLowerCase()
            ) {
                return;
            }

        }

        const heading =
            line.match(/^(#{1,3})\s+(.*)$/);

        const bullet =
            line.match(/^[-*]\s+(.*)$/);

        const number =
            line.match(/^\d+\.\s+(.*)$/);

        if (bullet || number) {

            currentParagraph = null;

            const type = bullet ? 'UL' : 'OL';

            if (
                !currentList ||
                currentList.tagName !== type
            ) {

                currentList =
                    document.createElement(type);

                root.appendChild(currentList);

            }

            const item = document.createElement('li');

            item.appendChild(
                formatInline((bullet || number)[1])
            );

            currentList.appendChild(item);

            return;

        }

        currentList = null;

        if (heading) {

            currentParagraph = null;

            const element = document.createElement(
                heading[1].length === 3 ? 'h3' : 'h2'
            );

            element.appendChild(
                formatInline(heading[2])
            );

            root.appendChild(element);

        } else if (line.startsWith('>')) {

            currentParagraph = null;

            const quote =
                document.createElement('blockquote');

            quote.appendChild(
                formatInline(line.slice(1).trim())
            );

            root.appendChild(quote);

        } else if (/^---+$/.test(line)) {

            currentParagraph = null;

            root.appendChild(
                document.createElement('hr')
            );

        } else {

            if (!currentParagraph) {

                currentParagraph =
                    document.createElement('p');

                root.appendChild(currentParagraph);

            } else {

                currentParagraph.appendChild(
                    document.createElement('br')
                );

            }

            currentParagraph.appendChild(
                formatInline(line)
            );

        }

    });

}


/* MIND TO MARKET — EDITORIAL SIGNATURE */

function renderArticleSignature(root, author) {

    if (!root) return;

    const authorName =
        String(author || '').trim() || 'Corceptive Media';

    const normalise = value => String(value || '')
        .replace(/\s+/g, ' ')
        .replace(/^[—–-]\s*/, '')
        .trim()
        .toLowerCase();

    const legacyNames = [
        normalise(authorName),
        normalise('Corceptive Media'),
        normalise('By ' + authorName),
        normalise('By Corceptive Media')
    ];

    /* Remove an existing closing signature
       to prevent duplication */

    const last = root.lastElementChild;

    const previous = last
        ? last.previousElementSibling
        : null;

    if (
        last &&
        previous &&
        legacyNames.includes(normalise(last.textContent)) &&
        normalise(previous.textContent) ===
            'understand the mind. understand the market.'
    ) {
        last.remove();
        previous.remove();
    }

    /* Remove existing signature marker if present */

    if (
        root.lastElementChild &&
        normalise(root.lastElementChild.textContent) ===
            '[signature]'
    ) {
        root.lastElementChild.remove();
    }

    /* Create the external lighting wrapper */

    const signature = document.createElement('div');

    signature.className = 'article-signature-wrap';

    signature.innerHTML = `
        <div class="article-signature">

            <div class="signature-eyebrow">
                The Corceptive Journal
            </div>

            <div class="signature-name">
                Mind to <em>Market.</em>
            </div>

            <div class="signature-author">
                By ${escapeHTML(authorName)}
            </div>

            <div class="signature-divider"></div>

            <div class="signature-tagline">
                Understand the mind.
                Understand the market.
            </div>

        </div>
    `;

    root.appendChild(signature);

}

    
    // Use the same live discovery configuration as the catalogue.
    function initialiseArticleDiscovery() {
        const trigger = document.querySelector('#article-discovery-button');
        const dialog = document.querySelector('#article-discovery-dialog');
        if (!trigger || !dialog || typeof dialog.showModal !== 'function') return;
        const title = document.querySelector('#article-discovery-title');
        const content = document.querySelector('#article-discovery-content');
        let requestId = 0;

        dialog.querySelector('.close-dialog').addEventListener('click', () => dialog.close());
        dialog.addEventListener('click', event => {
            if (event.target === dialog) {
                const rect = dialog.getBoundingClientRect();
                if (event.clientX < rect.left || event.clientX > rect.right ||
                    event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
            }
        });

        trigger.addEventListener('click', async event => {
            if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
            event.preventDefault();
            if (dialog.open) return;
            const request = ++requestId;
            title.textContent = 'Discovery Session';
            content.textContent = 'Loading consultation details...';
            dialog.showModal();

        try {

            const response = await fetch(
                '/config/discovery-call.json',
                { cache: 'no-store' }
            );

            if (!response.ok) {
                throw new Error('Configuration unavailable');
            }

            const config = await response.json();
            if (request !== requestId) return;

            title.textContent =
                '$' + config.price + ' ' +
                config.currency + ' (taxes included; no additional charges) — ' +
                config.duration_minutes + ' minutes';

            content.replaceChildren();

            const introduction = document.createElement('p');

            introduction.textContent =
                'A private conversation about your business, marketing objectives and opportunities for growth.';

            content.appendChild(introduction);

            const payment = document.createElement('a');

            payment.className = 'discovery-payment-button';

            payment.textContent = 'Pay securely with PayPal ↗';

            let paymentURL = null;

            try {

                const url = new URL(config.payment_url);

                if (
                    url.protocol === 'https:' &&
                    (
                        url.hostname === 'paypal.com' ||
                        url.hostname.endsWith('.paypal.com')
                    )
                ) {
                    paymentURL = url.href;
                }

            } catch (error) {}

            if (config.enabled && paymentURL) {

                payment.href = paymentURL;
                payment.target = '_blank';
                payment.rel = 'noopener noreferrer';

            } else {

                payment.textContent =
                    'Payments opening soon';

                payment.setAttribute(
                    'aria-disabled', 'true'
                );

            }

            content.appendChild(payment);

            const instructions = document.createElement('div');

            instructions.className = 'discovery-instructions';

            const heading = document.createElement('strong');

            heading.textContent = 'After your payment';

            const message = document.createElement('p');

            message.textContent =
                'Please email your payment screenshot or PayPal transaction ID to:';

            const email = document.createElement('a');

            const address =
                config.confirmation_email ||
                'support@corceptivemedia.com';

            email.href = '/contact/?interest=' + encodeURIComponent('Discovery Call payment confirmation') + '#contact-form';

            email.textContent = address;

            const followup = document.createElement('p');

            followup.textContent =
                'Our team will verify your payment and personally get in touch to coordinate a suitable date and time for your session.';

            instructions.append(
                heading,
                message,
                email,
                followup
            );

            content.appendChild(instructions);

        } catch (error) {
            if (request !== requestId) return;

            content.textContent =
                'Consultation bookings are temporarily unavailable. Please try again later.';

        }

        });
    }

    function initialiseArticle() {

        const root =
            document.querySelector('#article-reader');

        if (!root) return;

        const slug = document.querySelector('meta[name="cm-article-slug"]')?.content || new URLSearchParams(location.search).get('slug');

        if (!slug) {
            root.textContent = 'Article not found.';
            return;
        }

        loadAPI(
            { action: 'article', slug: slug },

            async response => {
                await shareReady;
                const item = response.article;

                if (!item) {
                    root.textContent = 'Article not found.';
                    return;
                }

                document.title =
                    item.title + ' | Mind to Market';

                document.querySelector(
                    'meta[name="description"]'
                ).content = item.excerpt || '';

                const image = safeImage(item.image_url);
                const canonicalArticle = document.querySelector('link[rel="canonical"]')?.href;
                // The query-string reader is a browsing fallback, not a social share URL.
                // Share only a generated article page with crawler-readable metadata.
                const resolveShareURL = () => {
                    if (document.querySelector('meta[name="cm-article-slug"]')?.content === item.slug && canonicalArticle) return canonicalArticle;
                    if (!shareSlugs.has(item.slug)) return null;
                    return new URL(BASE + 'article/' + encodeURIComponent(item.slug) + '/', location.origin).href;
                };
                let shareURL = resolveShareURL();

                root.innerHTML = `

                   <div class="reader-hero ${image ? 'has-image' : ''}">
    <div class="reader-heading">

                        <div class="meta">${meta(item)}</div>

                        <h1>${escapeHTML(item.title)}</h1>

                        <p class="excerpt">
                            ${escapeHTML(item.excerpt)}
                        </p>

                        <div class="byline">
                            ${escapeHTML(
                                item.author || 'Corceptive Media'
                            )}
                            ·
                            ${escapeHTML(item.publish_date)}
                        </div>

                    </div>

                  

${image ? `
    <div class="reader-cover-wrap">
        <img class="reader-cover"
             src="${escapeHTML(image)}"
             alt="${escapeHTML(item.title)}">
    </div>
` : ''}

</div>

<div class="reader-layout">

                       <article class="reader-content" id="formatted-article"></article>

                        <aside class="reader-sidebar">

                            <div class="meta">
                                THE CORCEPTIVE JOURNAL
                            </div>

                            <h2>Mind to Market.</h2>

                            <p>
                                Understand the mind.
                                Understand the market.
                            </p>

                            <button class="share-button btn"
                                    type="button"
                                    id="share-article"
                                    aria-live="polite">
                                Copy article link
                            </button>

                            <hr>

                            <h3>Discover your next move.</h3>

                            <p>$55 USD · 45 minutes</p>

                            <a class="booking-button" id="article-discovery-button"
                               aria-haspopup="dialog" href="${BASE}#discovery">
                                Book a Discovery call
                            </a>

                        </aside>

                    </div>
                `;

          renderArticleContent(
    item.content,
    document.getElementById('formatted-article'),
    item.title
);

renderArticleSignature(
    document.getElementById('formatted-article'),
    item.author
);

                initialiseArticleDiscovery();

                const shareButton = document.querySelector('#share-article');
                const mobileScreen = window.matchMedia('(max-width: 767px), (hover: none) and (pointer: coarse)');
                const canShare = () => !!shareURL && mobileScreen.matches && typeof navigator.share === 'function'
                    && (!navigator.canShare || navigator.canShare({url: shareURL}));
                let feedbackTimer;
                const resetLabel = () => {
                    clearTimeout(feedbackTimer);
                    shareButton.textContent = !shareURL ? 'Share preview preparing…' : canShare() ? 'Share article' : 'Copy article link';
                };
                resetLabel();
                if (mobileScreen.addEventListener) mobileScreen.addEventListener('change', resetLabel);
                else if (mobileScreen.addListener) mobileScreen.addListener(resetLabel);

                let readinessTimer;
                let readinessChecks = 0;
                async function refreshShareURL() {
                    await refreshShareIndex();
                    shareURL = resolveShareURL();
                    if (shareURL && readinessTimer) clearInterval(readinessTimer);
                    resetLabel();
                    return shareURL;
                }
                if (!shareURL) {
                    readinessTimer = setInterval(async () => {
                        if (++readinessChecks >= 6) clearInterval(readinessTimer);
                        await refreshShareURL();
                    }, 20000);
                }

                async function copyArticleLink() {
                    try {
                        await navigator.clipboard.writeText(shareURL);
                    } catch {
                        // Legacy clipboard fallback, with a selectable URL if copy is blocked.
                        const field = document.createElement('textarea');
                        field.value = shareURL;
                        field.style.cssText = 'position:fixed;left:-9999px;top:0';
                        document.body.appendChild(field);
                        field.select();
                        let copied = false;
                        try { copied = document.execCommand('copy'); } catch {}
                        field.remove();
                        shareButton.focus();
                        if (!copied) {
                            window.prompt('Copy article link:', shareURL);
                            resetLabel();
                            return;
                        }
                    }
                    clearTimeout(feedbackTimer);
                    shareButton.textContent = 'Link copied ✓';
                    feedbackTimer = setTimeout(resetLabel, 2000);
                }

                shareButton.addEventListener('click', async () => {
                    if (!shareURL) {
                        shareButton.textContent = 'Checking share preview…';
                        if (!(await refreshShareURL())) {
                            shareButton.textContent = 'Preview not ready — try again shortly';
                            clearTimeout(feedbackTimer);
                            feedbackTimer = setTimeout(resetLabel, 4000);
                        } else {
                            // A second tap keeps mobile native sharing within a user gesture.
                            shareButton.textContent = canShare() ? 'Share article — tap again' : 'Copy article link — tap again';
                        }
                        return;
                    }
                    if (canShare()) {
                        try {
                            // Share only the resolved article URL; Android receivers handle titles inconsistently.
                            await navigator.share({url: shareURL});
                            return;
                        } catch (error) {
                            if (error && error.name === 'AbortError') return;
                        }
                    }
                    await copyArticleLink();
                });
            },

            () => {
                root.innerHTML =
                    '<p>Article unavailable or unpublished.</p>' +
                    '<a href="' + BASE +
                    '">Return to Mind to Market &rarr;</a>';
            }
        );
    }

    initialiseCatalogue();
    initialiseArticle();

})();
