/* 상담 버튼 중간 페이지: 구글 태그(전환 측정)를 먼저 불러온 뒤 카카오톡 상담으로 이동 */
(function () {
    var KAKAO = 'https://open.kakao.com/o/sbE57ahg';
    var GA_ID = 'G-G0WSZX6906';
    var done = false;
    function go() {
        if (done) return;
        done = true;
        location.replace(KAKAO);
    }
    window.dataLayer = window.dataLayer || [];
    function gtag() { dataLayer.push(arguments); }
    window.gtag = gtag;
    gtag('js', new Date());
    gtag('config', GA_ID);
    gtag('event', 'generate_lead', { method: 'kakao', event_callback: go, event_timeout: 1500 });
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
    s.onerror = go;
    document.head.appendChild(s);
    setTimeout(go, 1800);
})();
