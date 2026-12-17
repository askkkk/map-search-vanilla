<?php

$action = 'json';

require_once __DIR__ . '/logic/boardCommonFunction.php';
include __DIR__ . '/../http/preProcess.php';
require __DIR__ . '/../http/authorizeWrite.php';

// 인증과 인가를 통과한 회원의 등록 입력을 확인한다.
if ($serviceResult['success']) {
	$boardId = $postData['board_id'] ?? null;
	$title = $postData['title'] ?? null;
	$content = $postData['content'] ?? null;

	// 필수 입력이 스키마의 타입과 길이 조건을 충족하는지 검사한다.
	if (!isValidBoardWriteInput($boardId, $title, $content)) {
		$serviceResult = boardResult(false, 400, 'INVALID_INPUT', '게시글 입력값을 확인해 주세요.');
	}
}

// 입력 검증을 통과하면 인증된 회원을 작성자로 저장한다.
if ($serviceResult['success']) {
	$now = gmdate('Y-m-d H:i:s');
	$query = $builder->buildInsert('board', [
		'board_id' => $boardId,
		'title' => $title,
		'content' => $content,
		'mem_idx' => (int) $currentMember['idx'],
		'reg_date' => $now,
		'update_date' => $now,
		'last_touched' => $now,
	]);
	$response = $database->insert('board', $query, null)['response'];
	$insertId = $response['body']['insertId'] ?? null;

	// 한 행이 저장되고 새 게시글 번호가 생성됐는지 확인한다.
	if ($response['header']['resultMsg'] !== 'OK'
		|| $response['body']['affectedRows'] !== 1
		|| $insertId === null) {
		$serviceResult = boardResult(false, 500, 'DATABASE_ERROR', '게시글 등록 중 오류가 발생했습니다.');
	} else {
		$serviceResult = boardResult(true, 201, 'REGISTERED', data: ['idx' => $insertId]);
	}
}

include __DIR__ . '/../http/postProcess.php';
