#!/usr/bin/env python3
"""Generate Active Directory course pages for SKL Academy."""
from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(Path(__file__).resolve().parent))

from ad_content.m01_03 import MODULES as M01  # noqa: E402
from ad_content.m04_06 import MODULES as M04  # noqa: E402
from ad_content.m07_10 import MODULES as M07  # noqa: E402

MODULES = M01 + M04 + M07
COURSE = ROOT / "courses" / "ad"


def fix_sidebar_labels():
    result = []
    for m in MODULES:
        subs = [(s["id"], s["title"]) for s in m["sections"]]
        result.append((m["slug"], m["sidebar"], m["num"], subs))
    return result


SIDEBAR = fix_sidebar_labels()

SVG_SUN = """<svg class="theme-icon-sun" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 2.25a.75.75 0 01.75.75v2.25a.75.75 0 01-1.5 0V3a.75.75 0 01.75-.75zM7.5 12a4.5 4.5 0 119 0 4.5 4.5 0 01-9 0zM18.894 6.166a.75.75 0 00-1.06-1.06l-1.591 1.59a.75.75 0 101.06 1.061l1.591-1.59zM21.75 12a.75.75 0 01-.75.75h-2.25a.75.75 0 010-1.5H21a.75.75 0 01.75.75zM17.834 18.894a.75.75 0 001.06-1.06l-1.59-1.591a.75.75 0 10-1.061 1.06l1.59 1.591zM12 18a.75.75 0 01.75.75V21a.75.75 0 01-1.5 0v-2.25A.75.75 0 0112 18zM7.758 17.303a.75.75 0 00-1.061-1.06l-1.591 1.59a.75.75 0 001.06 1.061l1.591-1.59zM6 12a.75.75 0 01-.75.75H3a.75.75 0 010-1.5h2.25A.75.75 0 016 12zM6.697 7.757a.75.75 0 001.06-1.06l-1.59-1.591a.75.75 0 00-1.061 1.06l1.59 1.591z"/>
                </svg>"""

SVG_MOON = """<svg class="theme-icon-moon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
                    <path fill-rule="evenodd" d="M9.528 1.718a.75.75 0 01.162.819A8.97 8.97 0 009 6a9 9 0 009 9 8.97 8.97 0 003.463-.69.75.75 0 01.981.98 10.503 10.503 0 01-9.694 6.46c-5.799 0-10.5-4.701-10.5-10.5 0-4.368 2.667-8.112 6.46-9.694a.75.75 0 01.818.162z" clip-rule="evenodd"/>
                </svg>"""

SVG_SETTINGS = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"></path>
                    <circle cx="12" cy="12" r="3"></circle>
                </svg>"""

SVG_NEXT = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M8.59 16.59L13.17 12 8.59 7.41 10 6l6 6-6 6-1.41-1.41z"/></svg>"""
SVG_EXIT = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M17 7l-1.41 1.41L18.17 11H8v2h10.17l-2.58 2.58L17 17l5-5zM4 5h8V3H4c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h8v-2H4V5z"/></svg>"""
SVG_CLOSE = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
                        <path fill-rule="evenodd" d="M5.47 5.47a.75.75 0 011.06 0L12 10.94l5.47-5.47a.75.75 0 111.06 1.06L13.06 12l5.47 5.47a.75.75 0 11-1.06 1.06L12 13.06l-5.47 5.47a.75.75 0 01-1.06-1.06L10.94 12 5.47 6.53a.75.75 0 010-1.06z" clip-rule="evenodd"/>
                    </svg>"""


def build_sidebar(current_slug: str) -> str:
    parts = []
    for slug, sidebar_title, _num, subs in SIDEBAR:
        is_current = slug == current_slug
        active_btn = " active" if is_current else ""
        style = ' style="max-height: 1000px;"' if is_current else ""
        links = []
        for i, (sid, label) in enumerate(subs):
            if is_current:
                href = f"#{sid}"
                cls = "subtopic active" if i == 0 else "subtopic"
            else:
                href = f"../{slug}/#{sid}"
                cls = "subtopic"
            links.append(f'                        <a href="{href}" class="{cls}">{label}</a>')
        parts.append(
            f"""                <div class="topic">
                    <button class="topic-btn{active_btn}">{sidebar_title}</button>
                    <div class="subtopics"{style}>
{chr(10).join(links)}
                    </div>
                </div>"""
        )
    return "\n                \n".join(parts)


def build_content(module: dict) -> str:
    sections = []
    for s in module["sections"]:
        sections.append(
            f"""            <section id="{s['id']}" class="topic-section">
                <h2>{s['title']}</h2>
                <div class="lesson-content">
{s['html'].strip()}
                </div>
            </section>"""
        )
    return "\n\n".join(sections)


def redirect_html(slug: str) -> str:
    return f"""<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8">
  <link rel="canonical" href="https://skl-academy.tech/courses/ad/{slug}/">
  <meta http-equiv="refresh" content="0;url=/courses/ad/{slug}/">
  <script>location.replace("/courses/ad/{slug}/");</script>
  <title>Перенаправление…</title>
</head>
<body><p><a href="/courses/ad/{slug}/">Перейти к уроку</a></p></body>
</html>
"""


def page_html(module: dict, idx: int) -> str:
    slug = module["slug"]
    next_slug = MODULES[idx + 1]["slug"] if idx < len(MODULES) - 1 else None

    nav_btns = []
    if next_slug:
        nav_btns.append(
            f"""            <a href="../{next_slug}/" class="next-btn" title="Следующий урок">
                {SVG_NEXT}
            </a>"""
        )

    structured = ""
    if idx == 0:
        structured = f"""
    <script type="application/ld+json">
    {{
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      "itemListElement": [
        {{"@type": "ListItem", "position": 1, "name": "Главная", "item": "https://skl-academy.tech/"}},
        {{"@type": "ListItem", "position": 2, "name": "Active Directory", "item": "https://skl-academy.tech/courses/ad/{slug}/"}}
      ]
    }}
    </script>
    <script type="application/ld+json">
    {{
      "@context": "https://schema.org",
      "@type": "Course",
      "name": "Бесплатный курс Active Directory",
      "description": "Архитектура AD, OU, DNS, trusts, GPO, репликация, gMSA, Tiering, PKI и Disaster Recovery.",
      "provider": {{"@type": "Organization", "name": "SKL Academy", "url": "https://skl-academy.tech"}},
      "courseMode": "online",
      "educationalLevel": "intermediate",
      "inLanguage": "ru",
      "isAccessibleForFree": true
    }}
    </script>"""

    return f"""<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="description" content="{module['description']}">
    <meta name="keywords" content="{module['keywords']}">
    <meta name="author" content="SKL Academy">
    <meta name="robots" content="index, follow">
    <meta property="og:title" content="{module['page_title']}">
    <meta property="og:description" content="{module['description']}">
    <meta property="og:type" content="article">
    <meta property="og:url" content="https://skl-academy.tech/courses/ad/{slug}/">
    <meta property="og:site_name" content="SKL Academy">
    <meta name="twitter:card" content="summary">
    <meta name="twitter:title" content="{module['page_title']}">
    <meta name="twitter:description" content="{module['description']}">
    <title>{module['page_title']}</title>
    <link rel="canonical" href="https://skl-academy.tech/courses/ad/{slug}/">
    <link rel="stylesheet" href="../../courses.css?v=20260714-lists">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.7.0/styles/atom-one-dark.min.css">
    <link rel="icon" href="../../../images/icon.ico" type="image/x-icon">{structured}
</head>
<body data-course="ad">
    <header>
        <div class="menu-toggle" id="menuToggle">
            <span></span>
            <span></span>
            <span></span>
        </div>
        <h1 class="header-title">Active Directory</h1>
        <div class="header-buttons">
            <div class="color-scheme-buttons">
                <button class="color-scheme-btn" data-color="purple" title="Фиолетовая схема" aria-label="Фиолетовая цветовая схема">
                    <span class="color-dot" style="background: #6c63ff;"></span>
                </button>
                <button class="color-scheme-btn" data-color="orange" title="Оранжевая схема" aria-label="Оранжевая цветовая схема">
                    <span class="color-dot" style="background: #f97316;"></span>
                </button>
                <button class="color-scheme-btn" data-color="blue" title="Синяя схема" aria-label="Синяя цветовая схема">
                    <span class="color-dot" style="background: #3b82f6;"></span>
                </button>
            </div>
            <button class="theme-toggle-btn" id="themeToggle" title="Переключить тему" aria-label="Переключить тему">
                {SVG_SUN}
                {SVG_MOON}
            </button>
            <button class="mobile-settings-btn" id="mobileSettingsTrigger" title="Настройки" aria-label="Открыть настройки">
                {SVG_SETTINGS}
            </button>
{chr(10).join(nav_btns)}
            <a href="/" class="exit-btn" title="На главную">
                {SVG_EXIT}
            </a>
        </div>
    </header>

    <div class="container">
        <div id="sidebar" class="sidebar">
            <div class="course-structure">
{build_sidebar(slug)}
            </div>
        </div>

        <main id="content" class="content sidebar-active">
{build_content(module)}
        </main>
    </div>

    <script src="../../courses.js?v=20260602-sidebar"></script>
    <script src="https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.7.0/highlight.min.js"></script>
    <script>
        hljs.highlightAll();
        document.addEventListener('DOMContentLoaded', function() {{
            const subtopicLinks = document.querySelectorAll('.subtopic');
            subtopicLinks.forEach(link => {{
                link.addEventListener('click', function() {{
                    subtopicLinks.forEach(l => l.classList.remove('active'));
                    this.classList.add('active');
                }});
            }});
        }});
    </script>

    <div class="mobile-settings-menu" id="mobileSettingsMenu">
        <div class="mobile-settings-content">
            <div class="mobile-settings-header">
                <h3>Настройки</h3>
                <button class="mobile-settings-close" id="mobileSettingsClose" aria-label="Закрыть настройки">
                    {SVG_CLOSE}
                </button>
            </div>
            <div class="mobile-settings-section">
                <h4>Цветовая схема</h4>
                <div class="mobile-color-scheme-buttons">
                    <button class="mobile-color-scheme-btn" data-color="purple">
                        <span class="color-dot" style="background: #6c63ff;"></span>
                        <span>Фиолетовая</span>
                    </button>
                    <button class="mobile-color-scheme-btn" data-color="orange">
                        <span class="color-dot" style="background: #f97316;"></span>
                        <span>Оранжевая</span>
                    </button>
                    <button class="mobile-color-scheme-btn" data-color="blue">
                        <span class="color-dot" style="background: #3b82f6;"></span>
                        <span>Синяя</span>
                    </button>
                </div>
            </div>
            <div class="mobile-settings-section">
                <h4>Тема</h4>
                <button class="mobile-theme-toggle-btn" id="mobileThemeToggle">
                    <span class="theme-label">Светлая</span>
                    {SVG_SUN}
                    {SVG_MOON}
                </button>
            </div>
        </div>
    </div>
</body>
</html>
"""


def main() -> None:
    COURSE.mkdir(parents=True, exist_ok=True)
    for idx, module in enumerate(MODULES):
        slug = module["slug"]
        lesson_dir = COURSE / slug
        lesson_dir.mkdir(parents=True, exist_ok=True)
        (lesson_dir / "index.html").write_text(page_html(module, idx), encoding="utf-8")
        (COURSE / f"{slug}.html").write_text(redirect_html(slug), encoding="utf-8")
        nsec = len(module["sections"])
        nchars = sum(len(s["html"]) for s in module["sections"])
        print(f"OK {slug}  sections={nsec}  chars={nchars}")
    print(f"Generated {len(MODULES)} modules in {COURSE}")


if __name__ == "__main__":
    main()
