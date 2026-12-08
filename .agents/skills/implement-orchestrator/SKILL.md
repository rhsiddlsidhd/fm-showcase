---
name: implement-orchestrator
description: "기능 하나를 테스트 선행으로 구현하는 오케스트레이터. `.sdd/슬라이스/` 설계안의 요구사항을 작업 단위로 나누고, 작업 단위마다 test-engineer가 테스트를 쓰고 RED를 확인한 뒤에만 executor가 구현한다. 끝에 code-reviewer의 구조 판정과 사용자가 확정한 구조 작업, code-simplifier의 정리를 거쳐 다른 모델 계열의 verifier로 종합 검증한다. Claude Code와 Codex 어느 쪽에서도 같은 절차로 실행한다. '기능 구현해줘', '이 슬라이스 구현해줘', 'TDD로 구현', '테스트부터 짜고 구현', '챌린지 구현' 같은 구현 요청에 사용한다. '이어서 진행', '다시 실행', '멈춘 작업 단위부터 다시', '테스트 고쳐서 다시', '정리·검증만 다시', '이전 결과를 바탕으로 수정' 같은 후속 요청에도 사용한다. 질문·설명, 리뷰만 요청(code-review 사용), 테스트만 작성 요청, 설계안(.sdd) 작성, 문서·설정 수정, PR 작업에는 사용하지 않는다."
---

# 구현 오케스트레이터

이 skill의 원본은 `.claude/skills/implement-orchestrator/SKILL.md`다. 그 파일 전체를 읽고 따른다. 참조 파일도 그 폴더의 `references/`에 있다.

Codex가 오케스트레이터이면 `references/roles.md`의 「대체 모드」와 실행 수단 표의 「대체」 칸을 쓴다.
