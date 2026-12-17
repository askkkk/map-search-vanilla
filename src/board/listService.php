<?php

$action = 'json';

require_once __DIR__ . '/logic/boardCommonFunction.php';
include __DIR__ . '/../http/preProcess.php';

$serviceResult = ['success' => true];
$boardId = $getData['board_id'] ?? null;
$idx = null;

// 유효하지 않은 게시판 ID로 조회하지 않도록 오류를 기록한다.
if (!isValidBoardId($boardId)) {
	$serviceResult = boardResult(false, 400, 'INVALID_INPUT', '게시판 ID를 확인해 주세요.');
} elseif (array_key_exists('idx', $getData)) {
	$idx = parseBoardIdx($getData['idx']); // 글 번호가 제출되면 상세 조회에 사용할 양의 정수인지 확인한다.

	// 잘못된 글 번호로 목록 조회를 하지 않도록 오류를 기록한다.
	if ($idx === null) {
		$serviceResult = boardResult(false, 400, 'INVALID_INPUT', '게시글 번호를 확인해 주세요.');
	}
}

// 입력 검증을 통과한 요청만 게시판을 조회한다.
if ($serviceResult['success']) {
	$where = ['board_id' => $boardId];
	$columns = array_fill_keys(['idx', 'board_id', 'title', 'reg_date', 'update_date'], null);
	$databaseError = boardResult(false, 500, 'DATABASE_ERROR', '게시글 조회 중 오류가 발생했습니다.');

	if ($idx !== null) {
		// 상세는 공개하되 수정 가능 여부는 현재 세션으로 판단한다.
		require __DIR__ . '/../http/authenticate.php';
		header('Cache-Control: private, no-store');
		if (!$serviceResult['success'] && $serviceResult['status'] !== 401) {
			require __DIR__ . '/../http/postProcess.php';
			return;
		}

		$columns['mem_idx'] = null;
		$where['idx'] = $idx;
		$columns['content'] = null;
		$query = $builder->buildSelect('board', $columns, $where, ['orderBy' => ['idx' => 'DESC']]);
		$response = $database->select('board', $query)['response'];
		$items = $response['body']['items'] ?? [];

		if ($response['header']['resultMsg'] !== 'OK') {
			$serviceResult = $databaseError;
		} elseif ($items === []) {
			$serviceResult = boardResult(false, 404, 'BOARD_NOT_FOUND', '게시글을 찾을 수 없습니다.');
		} else {
			$item = $items[0];
			$item['can_edit'] = isMemberAuthorized($currentMember, ['user', 'admin'])
				&& (int) $currentMember['idx'] === (int) $item['mem_idx'];
			unset($item['mem_idx']);
			$serviceResult = boardResult(true, 200, 'BOARD_FOUND', data: ['item' => $item]);
		}
	} else {
		$pageSize = 10; // 페이지당 최대 조회 건수
		$requestedPage = filter_var($getData['page'] ?? '1', FILTER_VALIDATE_INT, [
			'options' => ['min_range' => 1],
		]) ?: 1;

		$countQuery = $builder->buildSelect('board', $builder->raw('COUNT(*) AS total'), $where, []);
		$countResponse = $database->select('board', $countQuery)['response'];

		if ($countResponse['header']['resultMsg'] !== 'OK') {
			$serviceResult = $databaseError;
		} else {
			$total = (int) $countResponse['body']['items'][0]['total'];
			$pageCount = intdiv($total, $pageSize) + (int) ($total % $pageSize !== 0);
			$page = min($requestedPage, max(1, $pageCount)); // 요청이 범위를 넘으면 마지막 페이지를 사용한다.
			$offset = ($page - 1) * $pageSize;
			$query = $builder->buildSelect('board', $columns, $where, [
				'orderBy' => ['idx' => 'DESC'],
				'limit' => $offset === 0 ? $pageSize : [$offset, $pageSize],
			]);
			$response = $database->select('board', $query)['response'];

			$serviceResult = $response['header']['resultMsg'] === 'OK'
				? boardResult(true, 200, 'BOARD_LIST', data: [
					'items' => $response['body']['items'],
					'total' => $total,
					'page' => $page,
					'page_count' => $pageCount,
				])
				: $databaseError;
		}
	}
}

include __DIR__ . '/../http/postProcess.php';
