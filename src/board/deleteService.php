<?php

$action = 'json';

require_once __DIR__ . '/logic/boardCommonFunction.php';
include __DIR__ . '/../http/preProcess.php';
require __DIR__ . '/../http/authorizeWrite.php';

// 인증과 인가를 통과한 회원의 삭제 대상을 확인한다.
if ($serviceResult['success']) {
	$boardId = $postData['board_id'] ?? null;
	$idx = parseBoardIdx($postData['idx'] ?? null);

	// 게시판 ID 또는 글 번호가 유효하지 않으면 오류를 기록한다.
	if ($idx === null || !isValidBoardId($boardId)) {
		$serviceResult = boardResult(false, 400, 'INVALID_INPUT', '게시글 입력값을 확인해 주세요.');
	}
}

// 입력 검증을 통과하면 게시판과 글 번호가 일치하는 본인 게시글을 삭제한다.
if ($serviceResult['success']) {
	$query = $builder->buildDelete('board', [
		'board_id' => $boardId,
		'idx' => $idx,
		'mem_idx' => (int) $currentMember['idx'],
	], null);
	$response = $database->delete('board', $query)['response'];

	// DB 실행 오류를 삭제 대상이 없는 경우와 구분한다.
	if ($response['header']['resultMsg'] !== 'OK') {
		$serviceResult = boardResult(false, 500, 'DATABASE_ERROR', '게시글 삭제 중 오류가 발생했습니다.');
	} elseif ($response['body']['affectedRows'] === 0) {
		// 게시판, 글 번호, 작성자가 모두 일치하는 행이 없으면 404로 응답한다.
		$serviceResult = boardResult(false, 404, 'BOARD_NOT_FOUND', '게시글을 찾을 수 없습니다.');
	} else {
		$serviceResult = boardResult(true, 200, 'DELETED', data: ['idx' => $idx]);
	}
}

include __DIR__ . '/../http/postProcess.php';
