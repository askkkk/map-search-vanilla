<?php

/**
 * 현재 지도 범위에서 이전 검색 범위를 뺀 조회 범위를 계산한다.
 *
 * @param array $bounds 현재·이전 범위의 북동/남서 꼭짓점. 좌표 순서는 위도, 경도이며 이전 값은 생략할 수 있다.
 * @return array|null ranges는 조회할 사각형, exclude는 제외할 이전 사각형이다.
 *                    각 사각형의 좌표 순서는 북, 동, 남, 서이며 현재 범위가 없으면 null을 반환한다.
 */
function getBounds(array $bounds = []): ?array
{
	if (!isset(
		$bounds['current_latlng_01'][0], $bounds['current_latlng_01'][1],
		$bounds['current_latlng_02'][0], $bounds['current_latlng_02'][1]
	)) {
		return null;
	}

	[$north, $east] = $bounds['current_latlng_01'];
	[$south, $west] = $bounds['current_latlng_02'];
	$current = [$north, $east, $south, $west];
	$fullBounds = ['ranges' => [$current], 'exclude' => null];

	// 이전 꼭짓점 중 일부가 생략되면 현재 범위 전체를 검색한다.
	if (!isset(
		$bounds['before_latlng_01'][0], $bounds['before_latlng_01'][1],
		$bounds['before_latlng_02'][0], $bounds['before_latlng_02'][1]
	)) {
		return $fullBounds;
	}

	[$previousNorth, $previousEast] = $bounds['before_latlng_01'];
	[$previousSouth, $previousWest] = $bounds['before_latlng_02'];
	// 기존 호출이 보낸 네 값이 모두 0인 이전 범위도 생략된 것으로 처리한다.
	if ($previousNorth == 0 && $previousEast == 0 && $previousSouth == 0 && $previousWest == 0) {
		return $fullBounds;
	}

	$overlapNorth = min($north, $previousNorth);
	$overlapEast = min($east, $previousEast);
	$overlapSouth = max($south, $previousSouth);
	$overlapWest = max($west, $previousWest);
	// 두 범위가 경계에서도 만나지 않으면 뺄 영역이 없다.
	if ($overlapSouth > $overlapNorth || $overlapWest > $overlapEast) {
		return $fullBounds;
	}

	$ranges = [];
	// 위·아래 띠는 현재 범위의 전체 폭을 사용한다.
	if ($north > $overlapNorth) {
		$ranges[] = [$north, $east, $overlapNorth, $west];
	}
	if ($south < $overlapSouth) {
		$ranges[] = [$overlapSouth, $east, $south, $west];
	}

	// 좌·우 띠는 나머지 가운데 높이만 사용한다.
	if ($west < $overlapWest) {
		$ranges[] = [$overlapNorth, $overlapWest, $overlapSouth, $west];
	}
	if ($east > $overlapEast) {
		$ranges[] = [$overlapNorth, $east, $overlapSouth, $overlapEast];
	}

	// 크기가 달라 띠가 세 개 이상 생기면 현재 사각형에서 이전 사각형을 통째로 제외한다.
	if (count($ranges) > 2) {
		$ranges = [$current];
	}

	return [
		'ranges' => $ranges,
		'exclude' => [$previousNorth, $previousEast, $previousSouth, $previousWest],
	];
}
