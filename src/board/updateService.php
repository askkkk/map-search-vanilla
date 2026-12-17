<?php

$action = 'json';

require_once __DIR__ . '/logic/boardCommonFunction.php';
include __DIR__ . '/../http/preProcess.php';
require __DIR__ . '/../http/authorizeWrite.php';

// 인증과 인가를 통과한 회원의 수정 대상과 입력값을 확인한다.
if ($serviceResult['success']) {
	$boardId = $postData['board_id'] ?? null;
	$idx = parseBoardIdx($postData['idx'] ?? null);
	$title = $postData['title'] ?? null;
	$content = $postData['content'] ?? null;

	// 글 번호 또는 게시글 입력이 유효하지 않으면 오류를 기록한다.
	if ($idx === null || !isValidBoardWriteInput($boardId, $title, $content)) {
		$serviceResult = boardResult(false, 400, 'INVALID_INPUT', '게시글 입력값을 확인해 주세요.');
	}
}

// 입력 검증을 통과하면 작성자 조건과 함께 두 시각을 동시에 갱신한다.
if ($serviceResult['success']) {
	$now = gmdate('Y-m-d H:i:s');
	$query = $builder->buildUpdate('board', [
		'title' => $title,
		'content' => $content,
		'update_date' => $now,
		'last_touched' => $now,
	], [
		'board_id' => $boardId,
		'idx' => $idx,
		'mem_idx' => (int) $currentMember['idx'],
	], null);
	$response = $database->update('board', $query)['response'];

	// DB 실행 오류를 수정 대상이 없는 경우와 구분한다.
	if ($response['header']['resultMsg'] !== 'OK') {
		$serviceResult = boardResult(false, 500, 'DATABASE_ERROR', '게시글 수정 중 오류가 발생했습니다.');
	} elseif ($response['body']['affectedRows'] === 0) {
		// 게시판, 글 번호, 작성자가 모두 일치하는 행이 없으면 404로 응답한다.
		$serviceResult = boardResult(false, 404, 'BOARD_NOT_FOUND', '게시글을 찾을 수 없습니다.');
	} else {
		$serviceResult = boardResult(true, 200, 'UPDATED', data: ['idx' => $idx]);
	}
}

include __DIR__ . '/../http/postProcess.php';
