# SPOTTO! Server

**한 줄 소개:** 나의 동네 친구를 찾고 같이 활동하는 재밌는 방법

## 데모 (예정)

- 영어 시연 영상: (예정)
- API 서버 주소: (예정)

## 핵심 기능

- 지도 기반 소통
- 번호판 콜렉션

## 기술 스택

| 구분   | 사용 기술               |
| ------ | ----------------------- |
| 서버   | Nest.js                 |
| DB     | PostgreSQL              |
| 인프라 | Docker Compose, AWS EC2 |

## 팀

| 이름   | 역할          |
| ------ | ------------- |
| 장하은 | 조장 · 백엔드 |
| 윤기진 | 프론트엔드    |
| 조세연 | 디자인        |

## 문서

문서는 이 레포의 `docs/` 폴더에 **파일**로 둡니다. 피그마·IA 시트 같은 원본 링크는 각 문서 파일 맨 위에 적습니다.

| 문서                 | 파일                                                     |
| -------------------- | -------------------------------------------------------- |
| 페르소나 · 이동 흐름 | [docs/01_persona-flow.md](docs/01_persona-flow.md)       |
| IA                   | [docs/02_ia.md](docs/02_ia.md)                           |
| DB 설계 (ERD)        | [docs/03_db.md](docs/03_db.md)                           |
| 기능정의서 (예정)    | [docs/04_functional-spec.md](docs/04_functional-spec.md) |
| 화면정의서 (예정)    | [docs/05_screen-spec.md](docs/05_screen-spec.md)         |
| API 명세             | [docs/06_api.md](docs/06_api.md)                         |

## 실행 방법

```bash
cp .env.example .env
docker compose up -d --build
```

## 데이터 출처

- 도시 목록: Location data from [GeoNames](https://www.geonames.org), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)