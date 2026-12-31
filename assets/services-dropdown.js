(()=>{const sel="header .cm-services-menu",hovered=new WeakSet();const menus=()=>document.querySelectorAll(sel);const close=m=>{m.open=false;hovered.delete(m)};document.addEventListener("pointerover",e=>{if(e.pointerType!=="mouse")return;const m=e.target.closest(sel);if(!m||m.classList.contains("cm-services-mobile")||m.contains(e.relatedTarget)||m.closest(".mobile-nav,.navlinks.open,.about-nav-links.open,.service-nav.open"))return;if(!m.open){menus().forEach(x=>{if(x!==m)close(x)});m.open=true;hovered.add(m)}});document.addEventListener("pointerout",e=>{if(e.pointerType!=="mouse")return;const m=e.target.closest(sel);if(m&&hovered.has(m)&&!m.contains(e.relatedTarget)&&!m.contains(document.activeElement))close(m)});document.addEventListener("click",e=>{const m=e.target.closest(sel);menus().forEach(x=>{if(x!==m)close(x)});if(!m)return;const summary=e.target.closest("summary");if(summary&&m.open&&hovered.has(m)&&!e.target.closest("a")){e.preventDefault();hovered.delete(m)}else if(e.target.closest("a"))close(m)});document.addEventListener("focusout",e=>{const m=e.target.closest(sel);if(m&&!m.contains(e.relatedTarget))close(m)});document.addEventListener("keydown",e=>{if(e.key!=="Escape")return;if([...menus()].some(m=>m.open))e.preventDefault();menus().forEach(m=>{if(m.open){const inside=m.contains(document.activeElement);close(m);if(inside)m.querySelector("summary")?.focus()}})});})();
/* Standardize Careers header navigation order */

(() => {
    function normalizeNavigation() {
        document.querySelectorAll(
            "header.cm-careers-header nav"
        ).forEach(nav => {
            const services = nav.querySelector(
                ":scope > details.cm-services-menu:not(.cm-careers-menu)"
            );

            const about = nav.querySelector(
                ':scope > a[href="/about"], :scope > a[href="/about/"]'
            );

            if (services && about) {
                nav.insertBefore(services, about);
            }
        });
    }

    if (document.readyState === "loading") {
        document.addEventListener(
            "DOMContentLoaded",
            normalizeNavigation
        );
    } else {
        normalizeNavigation();
    }
})();
/* Separate Careers navigation touch targets */

(() => {
    function fixCareersTargets() {
        document.querySelectorAll(
            "header details.cm-careers-menu"
        ).forEach(menu => {
            const summary = menu.querySelector("summary");
            const link = summary?.querySelector(
                "a.cm-careers-overview"
            );

            if (!link) return;

            const group = document.createElement("div");
            group.className = "cm-careers-target-group";

            menu.before(group);
            group.appendChild(link);
            group.appendChild(menu);

            summary.setAttribute(
                "aria-label",
                "Show Careers options"
            );
        });
    }

    function init() {
        fixCareersTargets();

        const observer = new MutationObserver(
            fixCareersTargets
        );

        observer.observe(document.body, {
            childList: true,
            subtree: true
        });
    }

    if (document.readyState === "loading") {
        document.addEventListener(
            "DOMContentLoaded", init, { once: true }
        );
    } else {
        init();
    }
})();

/* Public policy links for existing directory pages. */
(function(){if(document.querySelector('script[src^="/assets/legal-footer.js"]'))return;var s=document.createElement('script');s.src='/assets/legal-footer.js?v=1';s.defer=true;document.head.appendChild(s);})();
