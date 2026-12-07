// Vercel은 루트 api/의 파일마다 함수를 만든다. 테스트가 함수로 배포되지 않도록
// 구현과 테스트는 server/에 두고, 이 파일은 진입점으로 다시 내보내기만 한다.
export { default } from "../server/ip-geolocation.js";
