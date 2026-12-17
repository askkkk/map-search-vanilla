<?php

const BOARD_ID_PATTERN = '/\A.{1,64}\z/us'; // PCRE2 전체 일치 패턴. UTF-8 게시판 ID를 줄바꿈을 포함해 1~64자로 제한한다.

const BOARD_TITLE_PATTERN = '/\A.{1,200}\z/us'; // PCRE2 전체 일치 패턴. UTF-8 제목을 줄바꿈을 포함해 1~200자로 제한한다.

const BOARD_NON_WHITESPACE_PATTERN = '/(*UCP)\S/u'; // PCRE2 유니코드 문자 속성 패턴. 공백이 아닌 문자가 하나 이상 있는지 확인한다.

/**
 * 제출값이 NUL 없이 내용이 있는 유효한 UTF-8 문자열인지 확인한다.
 *
 * @param mixed $value 제출된 게시판 ID, 제목 또는 본문
 * @return bool 게시판 텍스트로 사용할 수 있으면 true
 */
function isValidBoardText(mixed $value): bool
{
	// 배열, 누락된 값, NUL 문자가 포함된 값은 텍스트 검사에서 거부한다.
	if (!is_string($value) || str_contains($value, "\0")) {
		return false;
	}

	return preg_match(BOARD_NON_WHITESPACE_PATTERN, $value) === 1;
}

/**
 * 제출된 게시판 ID의 문자 수와 문자열 유효성을 확인한다.
 *
 * @param mixed $boardId 게시판을 구분하는 제출값
 * @return bool 유효한 게시판 ID이면 true
 */
function isValidBoardId(mixed $boardId): bool
{
	// 유효한 텍스트에만 게시판 ID의 길이 제한을 적용한다.
	if (!isValidBoardText($boardId)) {
		return false;
	}

	return preg_match(BOARD_ID_PATTERN, $boardId) === 1;
}

/**
 * GET 또는 POST로 받은 글 번호를 양의 정수로 변환한다.
 *
 * @param mixed $value 요청에서 받은 글 번호
 * @return int|null 유효한 게시글 번호 또는 검증 실패 시 null
 */
function parseBoardIdx(mixed $value): ?int
{
	// 요청의 단일 값은 문자열이므로 그 외 타입을 거부한다.
	if (!is_string($value)) {
		return null;
	}

	$idx = filter_var($value, FILTER_VALIDATE_INT, [
		'options' => ['min_range' => 1],
	]);

	// 양의 정수로 변환할 수 없거나 정수 범위를 벗어난 값은 거부한다.
	if ($idx === false) {
		return null;
	}

	return $idx;
}

/**
 * 등록 또는 수정에 필요한 게시판 ID, 제목, 본문을 검사한다.
 *
 * @param mixed $boardId 게시판을 구분하는 제출값
 * @param mixed $title 게시글 제목 제출값
 * @param mixed $content 게시글 본문 제출값
 * @return bool 모든 입력이 유효하면 true
 */
function isValidBoardWriteInput(mixed $boardId, mixed $title, mixed $content): bool
{
	// 게시판 ID가 유효한지 먼저 확인한다.
	if (!isValidBoardId($boardId)) {
		return false;
	}

	// 제목의 인코딩, 공백, NUL 여부와 200자 제한을 검사한다.
	if (!isValidBoardText($title) || preg_match(BOARD_TITLE_PATTERN, $title) !== 1) {
		return false;
	}

	// 본문의 바이트 수를 세기 전에 텍스트가 유효한지 확인한다.
	if (!isValidBoardText($content)) {
		return false;
	}

	return strlen($content) <= 100000;
}

/**
 * 공통 HTTP 후처리에 전달할 게시판 응답을 구성한다.
 *
 * @param bool $success 게시판 요청의 성공 여부
 * @param int $status HTTP 상태 코드
 * @param string $code 클라이언트가 처리 결과를 식별하는 코드
 * @param string|null $message 사용자에게 표시할 메시지
 * @param array|null $data 게시글 목록, 본문 또는 번호 등 응답 데이터
 * @return array 공통 후처리용 게시판 응답
 */
function boardResult(
	bool $success,
	int $status,
	string $code,
	?string $message = null,
	?array $data = null
): array {
	$result = ['success' => $success, 'code' => $code, 'status' => $status];

	// 표시할 메시지가 전달된 경우 응답에 추가한다.
	if ($message !== null) {
		$result['message'] = $message;
	}

	// 응답 데이터가 전달된 경우 빈 배열도 포함한다.
	if ($data !== null) {
		$result['data'] = $data;
	}

	return $result;
}
