# DDGYM_WEBPAGE
## 블로그 글 추가하기

1. `blog/posts/` 에 `YYYY-MM-DD-영문주소.md` 파일을 만듭니다. 맨 위에 아래 정보를 적습니다.

   ```
   ---
   title: 글 제목
   description: 목록·검색결과에 보일 한두 줄 요약
   date: 2026-12-05
   author: 배명원 대표
   slug: url-slug
   ---
   ```

2. 본문: 빈 줄로 문단 구분, `## 소제목`, `* 목록`, `> 인용`, `**굵게**`.
3. `npm run build` → `blog/index.html`(목록), `blog/<slug>/index.html`(글), `blog/rss.xml`(RSS), `sitemap.xml`, 홈페이지 최신 글 영역이 갱신됩니다.
   메뉴·푸터는 `index.html` 에서 복사되므로 메뉴를 바꾼 뒤에도 `npm run build` 를 다시 실행하세요.
