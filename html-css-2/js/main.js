// Четыре интерактивных элемента: мобильное меню, табы тарифов, модальное окно после
// отправки формы и кнопка «наверх». Плюс появление секций при прокрутке.
(() => {
    "use strict";

    // ---------- 1. Мобильное меню ----------
    const toggle = document.querySelector(".nav-toggle");
    const nav = document.querySelector(".site-nav");

    if (toggle && nav) {
        const setMenu = (open) => {
            toggle.setAttribute("aria-expanded", String(open));
            nav.classList.toggle("is-open", open);
            toggle.querySelector(".visually-hidden").textContent = open ? "Закрыть меню" : "Открыть меню";
        };

        toggle.addEventListener("click", () => {
            setMenu(toggle.getAttribute("aria-expanded") !== "true");
        });

        // Переход по ссылке закрывает меню: иначе оно перекрывает контент
        nav.addEventListener("click", (event) => {
            if (event.target.closest("a")) setMenu(false);
        });

        document.addEventListener("keydown", (event) => {
            if (event.key === "Escape" && nav.classList.contains("is-open")) {
                setMenu(false);
                toggle.focus();
            }
        });
    }

    // ---------- 2. Табы тарифов ----------
    const tabs = [...document.querySelectorAll('[role="tab"]')];
    const panels = [...document.querySelectorAll('[role="tabpanel"]')];

    if (tabs.length) {
        const select = (index) => {
            tabs.forEach((tab, i) => {
                const active = i === index;
                tab.setAttribute("aria-selected", String(active));
                tab.tabIndex = active ? 0 : -1;
                panels[i].hidden = !active;
            });
        };

        tabs.forEach((tab, index) => {
            tab.addEventListener("click", () => select(index));

            // Стрелки переключают вкладку, как в нативном tablist
            tab.addEventListener("keydown", (event) => {
                const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
                if (!step) return;
                event.preventDefault();
                const next = (index + step + tabs.length) % tabs.length;
                select(next);
                tabs[next].focus();
            });
        });
    }

    // ---------- 3. Форма и модальное окно ----------
    const form = document.getElementById("request-form");
    const dialog = document.getElementById("thanks");

    if (form && dialog && typeof dialog.showModal === "function") {
        form.addEventListener("submit", (event) => {
            // Бэкенда нет: заявка не уходит на сервер, показываем подтверждение
            event.preventDefault();
            const name = form.querySelector("#name").value.trim();
            dialog.querySelector("p").textContent = name
                ? `${name}, спасибо! Перезвоним в течение рабочего дня.`
                : "Спасибо! Перезвоним в течение рабочего дня.";
            dialog.showModal();
            form.reset();
        });
    }

    // ---------- 4. Кнопка «наверх» ----------
    const toTop = document.querySelector(".to-top");

    if (toTop) {
        const update = () => {
            toTop.hidden = window.scrollY < 400;
        };

        update();
        addEventListener("scroll", update, { passive: true });
    }

    // ---------- 5. Появление секций при прокрутке ----------
    const sections = [...document.querySelectorAll("main > section")];
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (!reduce && "IntersectionObserver" in window) {
        sections.forEach((section) => section.classList.add("reveal"));

        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (!entry.isIntersecting) return;
                    entry.target.classList.add("is-visible");
                    observer.unobserve(entry.target);
                });
            },
            { rootMargin: "0px 0px -10% 0px" },
        );

        sections.forEach((section) => observer.observe(section));
    }
})();
