/*
 * Blog generator: blog/posts/*.md  →  blog/index.html + blog/<slug>/index.html + blog/rss.xml
 *
 * Post file format (front matter + simple markdown):
 *   ---
 *   title: 글 제목
 *   description: 목록·검색결과에 보일 한두 줄 요약
 *   date: 2026-12-05
 *   author: 배명원 대표
 *   slug: url-slug            (영문 소문자·숫자·하이픈)
 *   ---
 *   본문: 빈 줄로 문단 구분, "## 소제목", "* 목록", "> 인용", **굵게**
 *   마무리 문구: 줄 앞에 ">> " (크고 은은하게 가운데 정렬)
 *   앱 스토어 배지: 한 줄에 [[store-badges]]  (index.html 의 배지를 그대로 복사)
 *   이미지: 한 줄에 ![대체텍스트](/img/blog/파일.jpg)  (같은 이름의 .webp 가 있으면 자동 사용)
 *           빈 줄 없이 여러 줄 연속 → PC는 나란히, 모바일은 옆으로 넘겨보기
 *
 * The nav and footer are copied from index.html so the blog stays in sync.
 * Run: npm run build   (blog → CSS → blog again so every page gets the new CSS version)
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SITE = 'https://d-dgym.com';
const BLOG_DIR = path.join(ROOT, 'blog');
const POSTS_DIR = path.join(BLOG_DIR, 'posts');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong class="font-bold text-on-surface">$1</strong>');

function parsePost(file) {
    const raw = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
    const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
    if (!m) throw new Error(`front matter missing: ${file}`);
    const meta = {};
    m[1].split('\n').forEach((line) => {
        const i = line.indexOf(':');
        if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
    });
    for (const k of ['title', 'description', 'date', 'slug']) {
        if (!meta[k]) throw new Error(`"${k}" missing in ${file}`);
    }
    if (!/^[a-z0-9-]+$/.test(meta.slug)) throw new Error(`bad slug in ${file}`);
    meta.author = meta.author || 'd_d GYM';
    meta.body = m[2].trim();
    return meta;
}

function hash8(f) {
    return require('crypto').createHash('sha256').update(fs.readFileSync(path.join(ROOT, f))).digest('hex').slice(0, 8);
}

/* width/height of a JPEG or PNG, so images reserve their space */
function imgSize(file) {
    const b = fs.readFileSync(file);
    if (b.readUInt32BE(0) === 0x89504e47) return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
    let i = 2;
    while (i < b.length) {
        const m = b[i + 1];
        const len = b.readUInt16BE(i + 2);
        if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
        i += 2 + len;
    }
    throw new Error(`cannot read size of ${file}`);
}

/* App Store / Google Play badges + caption, copied from the app section of index.html */
const STORE_BADGES = (() => {
    const src = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    const a = src.indexOf('<div class="flex items-center justify-center gap-3">\n<a href="https://apps.apple.com');
    if (a < 0) throw new Error('store badges not found in index.html');
    const capEnd = src.indexOf('</p>', src.indexOf('</div>', a)) + 4;
    return src.slice(a, capEnd).replace(/src="img\//g, 'src="/img/');
})();

const SWIPE_ICON = '<svg class="ms-icon text-lg" viewBox="0 -960 960 960" aria-hidden="true" focusable="false"><path d="M470-80q-21.88 0-41.94-8T392-112L184-320l15-22q11-16 28.5-22.5T264-366l96 26v-340q0-12.75 8.68-21.38 8.67-8.62 21.5-8.62 12.82 0 21.32 8.62 8.5 8.63 8.5 21.38v420l-124-33 139.18 139.18Q442-147 451.13-143.5q9.13 3.5 18.87 3.5h170q42 0 71-29t29-71v-180q0-12.75 8.68-21.38 8.67-8.62 21.5-8.62 12.82 0 21.32 8.62 8.5 8.63 8.5 21.38v180q0 66-47 113T640-80H470Zm17-290v-170q0-12.75 8.68-21.38 8.67-8.62 21.5-8.62 12.82 0 21.32 8.62 8.5 8.63 8.5 21.38v170h-60Zm126 0v-130q0-12.75 8.68-21.38 8.67-8.62 21.5-8.62 12.82 0 21.32 8.62 8.5 8.63 8.5 21.38v130h-60Zm-46 105Zm313-435H700v-40h133q-75-65-164.5-102.5T480-880q-99 0-188.5 37.5T127-740h133v40H80v-180h40v93q78-62 169-97.5T480-920q100 0 191 35.5T840-787v-93h40v180Z"/></svg>';

function renderBody(md) {
    return md.split(/\n\s*\n/).map((block) => {
        const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
        if (lines[0].startsWith('## ')) {
            return `<h2 class="mt-12 mb-4 text-[22px] md:text-[26px] font-extrabold tracking-tight text-on-surface">${inline(lines[0].slice(3))}</h2>`;
        }
        if (lines.every((l) => /^[*-] /.test(l))) {
            const lis = lines.map((l) => `<li class="flex gap-3"><span class="mt-[11px] h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true"></span><span>${inline(l.slice(2))}</span></li>`).join('\n');
            return `<ul class="my-6 flex flex-col gap-3 rounded-[24px] bg-surface-container-low p-6 md:p-7">\n${lis}\n</ul>`;
        }
        if (lines.length === 1 && lines[0] === '[[store-badges]]') {
            return `<div class="my-10 flex flex-col items-center gap-3">\n${STORE_BADGES}\n</div>`;
        }
        const IMG_RE = /^!\[([^\]]*)\]\((\/[^)\s]+)\)$/;
        if (lines.every((l) => IMG_RE.test(l))) {
            const imgs = lines.map((l) => {
                const [, alt, src] = l.match(IMG_RE);
                const file = path.join(ROOT, src);
                if (!fs.existsSync(file)) throw new Error(`image not found: ${src}`);
                const { w, h } = imgSize(file);
                const webp = src.replace(/\.(jpe?g|png)$/i, '.webp');
                const source = webp !== src && fs.existsSync(path.join(ROOT, webp)) ? `<source type="image/webp" srcset="${webp}?v=${hash8(webp.slice(1))}"/>` : '';
                return { alt, src, w, h, source, v: hash8(src.slice(1)) };
            });
            if (imgs.length === 1) {
                const i = imgs[0];
                return `<figure class="my-8"><picture>${i.source}<img src="${i.src}?v=${i.v}" width="${i.w}" height="${i.h}" alt="${esc(i.alt)}" loading="lazy" decoding="async" class="mx-auto block h-auto w-auto max-w-full max-h-[720px] rounded-[20px] border border-outline-variant/40"/></picture></figure>`;
            }
            /* several images in one block: side by side (same height) on desktop, swipe on mobile */
            const grid = imgs.length >= 4; /* 4장 이상: PC에서 2열 격자 */
            const items = imgs.map((i) => `<figure class="snap-center shrink-0 ${grid ? 'md:shrink' : 'md:shrink md:[flex:var(--r)_1_0%]'}" style="--r:${(i.w / i.h).toFixed(4)}"><picture>${i.source}<img src="${i.src}?v=${i.v}" width="${i.w}" height="${i.h}" alt="${esc(i.alt)}" loading="lazy" decoding="async" class="block h-[440px] w-auto max-w-none md:h-auto md:w-full md:max-w-full rounded-[20px] border border-outline-variant/40"/></picture></figure>`).join('\n');
            return `<div class="my-8">
<div class="md:hidden flex items-center justify-center gap-1.5 mb-3 text-on-surface-variant/60">${SWIPE_ICON}<span class="font-label-sm text-label-sm">옆으로 밀어보세요</span></div>
<div class="relative flex items-start gap-3 md:gap-4 overflow-x-auto md:overflow-visible snap-x snap-mandatory no-scrollbar -mx-5 px-5 md:mx-0 md:px-0${grid ? ' md:grid md:grid-cols-2' : ''}">
${items}
</div>
</div>`;
        }
        if (lines.every((l) => l.startsWith('>> '))) {
            const ps = lines.map((l) => `<p>${inline(l.slice(3))}</p>`).join('\n');
            return `<div class="mt-16 mb-6 flex flex-col items-center text-center"><span class="mb-8 h-px w-16 bg-gradient-to-r from-transparent via-primary/50 to-transparent" aria-hidden="true"></span><div class="flex flex-col gap-3 text-[19px] md:text-[22px] font-medium leading-[1.8] tracking-tight text-on-surface-variant/80 break-keep">\n${ps}\n</div></div>`;
        }
        if (lines.every((l) => l.startsWith('>'))) {
            const ps = lines.map((l) => `<p>${inline(l.replace(/^>\s?/, ''))}</p>`).join('\n');
            return `<blockquote class="my-8 border-l-4 border-primary pl-5 md:pl-6 flex flex-col gap-2 text-[18px] md:text-[20px] font-semibold leading-relaxed text-on-surface">\n${ps}\n</blockquote>`;
        }
        return `<p class="my-5">${lines.map(inline).join('<br/>')}</p>`;
    }).join('\n');
}

function fmtDate(iso) {
    const [y, mo, d] = iso.split('-').map(Number);
    return `${y}년 ${mo}월 ${d}일`;
}

/* --- pieces copied from index.html --- */
const index = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const pick = (start, end) => {
    const a = index.indexOf(start);
    const b = index.indexOf(end, a);
    if (a < 0 || b < 0) throw new Error(`could not find ${start} in index.html`);
    return index.slice(a, b + end.length);
};
const ACTIVE = 'text-primary border-b-2 border-primary pb-1 font-label-bold text-label-bold';
const IDLE = 'text-on-surface-variant font-label-md text-label-md hover:text-primary';
let nav = pick('<nav', '</nav>')
    .replace(/href="#/g, 'href="/#')
    .replace(ACTIVE, IDLE)
    .replace('class="text-primary font-label-bold text-label-bold py-2"', 'class="text-on-surface-variant font-label-md text-label-md py-2 hover:text-primary transition-colors duration-300"');
nav = nav.replace(new RegExp(`class="${IDLE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}( transition-all duration-300)?" href="/blog/"`), `class="${ACTIVE}$1" href="/blog/" aria-current="page"`);
const footer = pick('<footer', '</footer>');
/* privacy / terms modals opened from the footer */
const modals = index.slice(index.indexOf('</footer>') + '</footer>'.length, index.indexOf('<!-- Formspree Ajax SDK -->')).trim();
if (!modals.includes('id="privacy-modal"') || !modals.includes('id="terms-modal"')) throw new Error('modals not found in index.html');
const cssHref = `/styles.css?v=${hash8('styles.css')}`;
const jsHref = `/app.js?v=${hash8('app.js')}`;

function page({ title, description, url, ogType, jsonld, main }) {
    return `<!DOCTYPE html>
<html class="light scroll-smooth" lang="ko"><head>
<meta charset="utf-8"/>
<meta content="width=device-width, initial-scale=1.0" name="viewport"/>
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}"/>
<meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large"/>
<link rel="canonical" href="${url}"/>
<link rel="alternate" type="application/rss+xml" title="디디짐 블로그" href="${SITE}/blog/rss.xml"/>
<link rel="icon" href="/favicon.svg" type="image/svg+xml"/>
<link rel="icon" href="/favicon-32.png" sizes="32x32" type="image/png"/>
<link rel="apple-touch-icon" href="/apple-touch-icon.png"/>
<meta property="og:type" content="${ogType}"/>
<meta property="og:site_name" content="디디짐 (d_d GYM)"/>
<meta property="og:title" content="${esc(title)}"/>
<meta property="og:description" content="${esc(description)}"/>
<meta property="og:url" content="${url}"/>
<meta property="og:image" content="${SITE}/og-image.jpg"/>
<meta property="og:locale" content="ko_KR"/>
<meta name="twitter:card" content="summary_large_image"/>
<script type="application/ld+json">
${JSON.stringify(jsonld, null, 2)}
</script>
<link rel="preconnect" href="https://fonts.googleapis.com"/>
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous"/>
<link rel="stylesheet" href="${cssHref}"/>
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&amp;family=Inter:wght@400;500;600&amp;display=swap" rel="stylesheet" crossorigin="anonymous"/>
</head>
<body class="bg-background text-on-surface antialiased min-h-screen flex flex-col pb-[calc(3.25rem+env(safe-area-inset-bottom))] selection:bg-primary-fixed selection:text-on-primary-fixed overflow-x-hidden">
<!-- 이 파일은 scripts/build-blog.cjs 가 생성합니다. 직접 수정하지 말고 blog/posts/*.md 를 고친 뒤 npm run build:blog 를 실행하세요. -->
${nav}
<main id="top" class="flex-grow pt-20">
${main}
</main>
${footer}
${modals}
<script src="${jsHref}" defer></script>
</body></html>
`;
}

const CTA = `<aside class="mt-14 rounded-[28px] bg-primary text-white p-7 md:p-9 flex flex-col md:flex-row md:items-center gap-5 md:gap-8">
<div class="flex-1">
<p class="text-xl md:text-2xl font-extrabold tracking-tight">디디짐과 함께 시작해 보세요</p>
<p class="mt-2 text-sm md:text-[15px] text-white/85">상담은 카카오톡으로 편하게 문의해 주세요. 가격과 이달의 패키지도 확인할 수 있어요.</p>
</div>
<div class="flex flex-wrap gap-3">
<a href="/consult/" target="_blank" rel="noopener noreferrer" class="inline-flex items-center justify-center rounded-full bg-white text-primary px-6 py-3 font-bold whitespace-nowrap hover:opacity-90 transition-opacity">상담 신청</a>
<a href="/#pricing" class="inline-flex items-center justify-center rounded-full border border-white/50 px-6 py-3 font-bold whitespace-nowrap hover:bg-white/10 transition-colors">가격 보기</a>
</div>
</aside>`;

/* --- build --- */
const posts = fs.readdirSync(POSTS_DIR).filter((f) => f.endsWith('.md'))
    .map((f) => parsePost(path.join(POSTS_DIR, f)))
    .sort((a, b) => (a.date < b.date ? 1 : -1));
const slugs = new Set();
posts.forEach((p) => { if (slugs.has(p.slug)) throw new Error(`duplicate slug ${p.slug}`); slugs.add(p.slug); });

const publisher = { '@type': 'Organization', name: '디디짐 (d_d GYM)', logo: { '@type': 'ImageObject', url: `${SITE}/apple-touch-icon.png` } };

posts.forEach((p, i) => {
    const url = `${SITE}/blog/${p.slug}/`;
    const newer = posts[i - 1], older = posts[i + 1];
    const navLinks = [older && `<a href="/blog/${older.slug}/" class="group flex flex-col gap-1 rounded-[20px] border border-outline-variant/50 p-5 hover:border-primary transition-colors"><span class="text-xs text-on-surface-variant">이전 글</span><span class="font-bold group-hover:text-primary">${esc(older.title)}</span></a>`,
        newer && `<a href="/blog/${newer.slug}/" class="group flex flex-col gap-1 rounded-[20px] border border-outline-variant/50 p-5 hover:border-primary transition-colors md:text-right"><span class="text-xs text-on-surface-variant">다음 글</span><span class="font-bold group-hover:text-primary">${esc(newer.title)}</span></a>`].filter(Boolean).join('\n');
    const main = `<article class="px-container-padding-mobile md:px-container-padding-desktop max-w-3xl mx-auto py-12 md:py-20 break-keep">
<a href="/blog/" class="inline-flex items-center gap-1 text-sm font-semibold text-on-surface-variant hover:text-primary transition-colors">← 블로그 목록</a>
<header class="mt-6 mb-10 pb-8 border-b border-outline-variant/50">
<p class="font-label-bold text-label-bold tracking-[0.2em] text-primary">BLOG</p>
<h1 class="mt-3 text-[28px] md:text-[40px] leading-[1.25] font-extrabold tracking-tight">${esc(p.title)}</h1>
<p class="mt-4 text-sm text-on-surface-variant"><span class="font-semibold text-on-surface">${esc(p.author)}</span> · <time datetime="${p.date}">${fmtDate(p.date)}</time></p>
</header>
<div class="text-[16px] md:text-[17px] leading-[1.9] text-on-surface-variant">
${renderBody(p.body)}
</div>
${CTA}
${navLinks ? `<nav class="mt-10 grid md:grid-cols-2 gap-3" aria-label="다른 글">\n${navLinks}\n</nav>` : ''}
</article>`;
    const jsonld = {
        '@context': 'https://schema.org', '@type': 'BlogPosting',
        headline: p.title, description: p.description, datePublished: p.date, dateModified: p.date,
        author: { '@type': 'Person', name: p.author }, publisher,
        mainEntityOfPage: url, image: `${SITE}/og-image.jpg`, inLanguage: 'ko',
    };
    const dir = path.join(BLOG_DIR, p.slug);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), page({ title: `${p.title} | 디디짐 블로그`, description: p.description, url, ogType: 'article', jsonld, main }));
});

const cards = posts.map((p) => `<li><a href="/blog/${p.slug}/" class="group glass-card rounded-[28px] p-6 md:p-8 flex flex-col gap-3 h-full hover:shadow-xl transition-all duration-300">
<time datetime="${p.date}" class="text-xs font-semibold tracking-wide text-primary">${fmtDate(p.date)}</time>
<h2 class="text-xl md:text-2xl font-extrabold tracking-tight leading-snug group-hover:text-primary transition-colors">${esc(p.title)}</h2>
<p class="text-sm md:text-[15px] leading-relaxed text-on-surface-variant">${esc(p.description)}</p>
<span class="mt-auto pt-2 text-sm font-bold text-primary">읽어보기 →</span>
</a></li>`).join('\n');
const listMain = `<section class="px-container-padding-mobile md:px-container-padding-desktop max-w-5xl mx-auto py-12 md:py-20 break-keep">
<div class="text-center mb-10 md:mb-14 space-y-3">
<span class="block font-label-bold text-label-bold tracking-[0.2em] text-primary">BLOG</span>
<h1 class="text-[32px] md:text-[44px] font-extrabold tracking-tight">디디짐 블로그</h1>
<p class="text-on-surface-variant">트레이닝 현장에서 전하는 디디짐의 이야기</p>
</div>
${posts.length ? `<ul class="grid md:grid-cols-2 gap-4 md:gap-5">\n${cards}\n</ul>` : '<p class="text-center text-on-surface-variant">아직 글이 없어요.</p>'}
</section>`;
fs.writeFileSync(path.join(BLOG_DIR, 'index.html'), page({
    title: '디디짐 블로그 | 의정부 퍼스널 트레이닝센터',
    description: '디디짐 트레이너들이 트레이닝 현장에서 전하는 운동·관리 이야기.',
    url: `${SITE}/blog/`, ogType: 'website',
    jsonld: { '@context': 'https://schema.org', '@type': 'Blog', name: '디디짐 블로그', url: `${SITE}/blog/`, publisher,
        blogPost: posts.map((p) => ({ '@type': 'BlogPosting', headline: p.title, url: `${SITE}/blog/${p.slug}/`, datePublished: p.date })) },
    main: listMain,
}));

/* home page: latest posts section (between BLOG:LATEST markers) + cache-busting versions */
const START = '<!-- BLOG:LATEST:START -->', END = '<!-- BLOG:LATEST:END -->';
if (!index.includes(START) || !index.includes(END)) throw new Error('BLOG:LATEST markers missing in index.html');
const top = posts.slice(0, 3);
const readMore = '<span class="mt-auto pt-2 text-sm font-bold text-primary">읽어보기 →</span>';
let latestCards = '';
if (top.length === 1) {
    const p = top[0];
    latestCards = `<a href="/blog/${p.slug}/" class="group glass-card rounded-[32px] p-7 md:p-10 grid md:grid-cols-[1.15fr_1fr] gap-5 md:gap-12 md:items-center hover:shadow-xl transition-all duration-300">
<div class="flex flex-col gap-3">
<time datetime="${p.date}" class="text-xs md:text-sm font-semibold tracking-wide text-primary">${fmtDate(p.date)} · ${esc(p.author)}</time>
<h3 class="text-[22px] md:text-[30px] leading-snug font-extrabold tracking-tight group-hover:text-primary transition-colors">${esc(p.title)}</h3>
</div>
<div class="flex flex-col gap-4">
<p class="text-[15px] md:text-base leading-relaxed text-on-surface-variant">${esc(p.description)}</p>
${readMore}
</div>
</a>`;
} else if (top.length > 1) {
    const cols = top.length === 2 ? 'md:grid-cols-2' : 'md:grid-cols-3';
    latestCards = `<div class="relative flex md:grid ${cols} gap-4 md:gap-5 overflow-x-auto md:overflow-visible snap-x snap-mandatory no-scrollbar -mx-5 px-5 md:mx-0 md:px-0 pb-2 md:pb-0">
${top.map((p) => `<a href="/blog/${p.slug}/" class="snap-center shrink-0 w-[85%] sm:w-[60%] md:w-auto group glass-card rounded-[28px] p-6 md:p-8 flex flex-col gap-3 hover:shadow-xl transition-all duration-300">
<time datetime="${p.date}" class="text-xs font-semibold tracking-wide text-primary">${fmtDate(p.date)}</time>
<h3 class="text-lg md:text-xl font-extrabold tracking-tight leading-snug group-hover:text-primary transition-colors">${esc(p.title)}</h3>
<p class="text-sm leading-relaxed text-on-surface-variant line-clamp-3">${esc(p.description)}</p>
${readMore}
</a>`).join('\n')}
</div>`;
}
const latestSection = top.length ? `<section class="py-section-gap px-container-padding-mobile md:px-container-padding-desktop max-w-7xl mx-auto break-keep" id="blog">
<div class="text-center mb-8 md:mb-12 space-y-3">
<span class="block font-label-bold text-label-bold tracking-[0.2em] text-primary">BLOG</span>
<h2 class="font-headline-lg-mobile md:font-headline-lg text-headline-lg-mobile md:text-[40px] md:leading-tight tracking-tight">디디짐 블로그</h2>
<p class="font-body-md text-body-md text-on-surface-variant">트레이닝 현장에서 전하는 디디짐의 이야기</p>
</div>
${latestCards}
<div class="mt-8 md:mt-10 text-center">
<a href="/blog/" class="inline-flex items-center justify-center rounded-full border border-outline-variant px-6 py-3 font-bold text-on-surface hover:border-primary hover:text-primary transition-colors">전체 글 보기 →</a>
</div>
</section>` : '';
const before = index.slice(0, index.indexOf(START) + START.length);
const after = index.slice(index.indexOf(END));
const rssLink = `<link rel="alternate" type="application/rss+xml" title="디디짐 블로그" href="${SITE}/blog/rss.xml"/>`;
let home = before + (latestSection ? `\n${latestSection}\n` : '\n') + after;
if (!home.includes('application/rss+xml')) home = home.replace(/(<link rel="canonical"[^>]*>\n)/, `$1${rssLink}\n`);
fs.writeFileSync(path.join(ROOT, 'index.html'), home
    .replace(/\/styles\.css\?v=[0-9a-f]+/g, cssHref)
    .replace(/\/app\.js\?v=[0-9a-f]+/g, jsHref));

/* sitemap */
const today = new Date().toISOString().slice(0, 10);
const urls = [[`${SITE}/`, (fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8').match(/<lastmod>([^<]+)/) || [, today])[1], 'monthly', '1.0'],
    [`${SITE}/blog/`, posts[0] ? posts[0].date : today, 'weekly', '0.8'],
    ...posts.map((p) => [`${SITE}/blog/${p.slug}/`, p.date, 'yearly', '0.6'])];
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(([loc, lm, cf, pr]) => `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${lm}</lastmod>\n    <changefreq>${cf}</changefreq>\n    <priority>${pr}</priority>\n  </url>`).join('\n')}
</urlset>
`);
/* RSS feed (네이버 서치어드바이저 RSS 제출용) */
const rfc822 = (d) => new Date(`${d}T09:00:00+09:00`).toUTCString();
const cdata = (h) => `<![CDATA[${h.replace(/]]>/g, ']]]]><![CDATA[>')}]]>`;
fs.writeFileSync(path.join(BLOG_DIR, 'rss.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:dc="http://purl.org/dc/elements/1.1/">
<channel>
<title>디디짐 블로그</title>
<link>${SITE}/blog/</link>
<description>의정부 1:1 PT 디디짐(d_d GYM) 트레이너들이 트레이닝 현장에서 전하는 운동·관리 이야기</description>
<language>ko</language>
<atom:link href="${SITE}/blog/rss.xml" rel="self" type="application/rss+xml"/>
${posts[0] ? `<lastBuildDate>${rfc822(posts[0].date)}</lastBuildDate>\n` : ''}${posts.map((p) => `<item>
<title>${esc(p.title)}</title>
<link>${SITE}/blog/${p.slug}/</link>
<guid isPermaLink="true">${SITE}/blog/${p.slug}/</guid>
<pubDate>${rfc822(p.date)}</pubDate>
<dc:creator>${esc(p.author)}</dc:creator>
<description>${esc(p.description)}</description>
<content:encoded>${cdata(renderBody(p.body))}</content:encoded>
</item>`).join('\n')}
</channel>
</rss>
`);

console.log(`blog: ${posts.length} post(s) built`);
