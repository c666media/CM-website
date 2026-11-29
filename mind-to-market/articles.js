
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

    function articleURL(item) {
        return BASE + 'article/?slug=' +
            encodeURIComponent(item.slug);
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

        const grid =
            document.querySelector('.article-grid');

        if (!grid) return;

        const filters =
            document.querySelectorAll('.filter');

        const featuredSection =
            document.querySelector('.featured-section');

        let items = [];
        let featured = null;
        let selected = 'all';

        if (featuredSection) {
            featuredSection.hidden = true;
        }

        grid.innerHTML =
            '<p class="cms-message">Loading perspectives...</p>';

        function applyFilter() {

            let pool = selected === 'all'
                ? items
                : [featured, ...items].filter(Boolean);

            const filtered = pool.filter(item =>
                selected === 'all' ||
                categories[item.category] === selected
            );

            if (!filtered.length) {
                grid.innerHTML =
                    '<p class="cms-message">' +
                    'New perspectives are coming soon.' +
                    '</p>';
                return;
            }

            grid.innerHTML =
                filtered.map(renderCard).join('');
        }

        filters.forEach(button => {

            button.addEventListener('click', () => {

                filters.forEach(filter => {
                    filter.classList.remove('active');
                    filter.setAttribute(
                        'aria-pressed', 'false'
                    );
                });

                button.classList.add('active');

                button.setAttribute(
                    'aria-pressed', 'true'
                );

                selected = button.dataset.filter;

                applyFilter();
            });
        });

        loadAPI(
            { action: 'list' },

            response => {

                items = Array.isArray(response.items)
                    ? response.items
                    : [];

                featured = response.featured || null;

                renderFeatured(featured);
                applyFilter();
            },

            () => {
                grid.innerHTML =
                    '<p class="cms-message">' +
                    'Unable to load articles. ' +
                    'Please refresh the page.' +
                    '</p>';
            }
        );
    }

    function initialiseArticle() {

        const root =
            document.querySelector('#article-reader');

        if (!root) return;

        const slug = new URLSearchParams(
            location.search
        ).get('slug');

        if (!slug) {
            root.textContent = 'Article not found.';
            return;
        }

        loadAPI(
            { action: 'article', slug: slug },

            response => {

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

                root.innerHTML = `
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
                        <img class="reader-cover"
                             src="${escapeHTML(image)}"
                             alt="${escapeHTML(item.title)}">
                    ` : ''}

                    <div class="reader-layout">

                        <article class="reader-content">
                            ${escapeHTML(item.content)}
                        </article>

                        <aside class="reader-sidebar">

                            <div class="meta">
                                THE CORCEPTIVE JOURNAL
                            </div>

                            <h2>Mind to Market.</h2>

                            <p>
                                Understand the mind.
                                Understand the market.
                            </p>

                            <a class="share-button"
                               href="https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(location.href)}"
                               target="_blank"
                               rel="noopener noreferrer">
                                Share on LinkedIn &rarr;
                            </a>

                            <button class="copy-button"
                                    id="copy-article">
                                Copy article link
                            </button>

                            <hr>

                            <h3>Discover your next move.</h3>

                            <p>$99 USD · 45 minutes</p>

                            <a class="booking-button"
                               href="${BASE}#discovery">
                                Book a Discovery call
                            </a>

                        </aside>

                    </div>
                `;

                document.querySelector('#copy-article')
                    .addEventListener('click', async event => {
                        try {
                            await navigator.clipboard.writeText(
                                location.href
                            );
                            event.target.textContent =
                                'Link copied';
                        } catch {
                            event.target.textContent =
                                'Copy the URL from your browser';
                        }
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
