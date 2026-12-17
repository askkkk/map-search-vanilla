<?php

/**
 * 가입과 로그인에서 이메일의 앞뒤 공백 및 대소문자를 동일하게 정리한다.
 * @param mixed $value 정규화할 이메일 입력값. 문자열이 아니면 원래 값을 유지한다.
 * @return mixed 앞뒤 공백을 제거하고 소문자로 변환한 이메일 또는 원래 입력값.
 */
function normalizeMemberId(mixed $value): mixed
{
	return is_string($value) ? strtolower(trim($value)) : $value;
}

/**
 * 이메일 입력의 타입, DB 컬럼 길이 및 형식을 검증한다.
 * @param mixed $value 검증할 이메일 아이디. 최대 254바이트의 이메일 문자열만 허용한다.
 * @return bool 유효한 이메일 아이디이면 true, 아니면 false.
 */
function isValidMemberId(mixed $value): bool
{
	return is_string($value)
		&& strlen($value) <= 254
		&& filter_var($value, FILTER_VALIDATE_EMAIL) !== false;
}

/**
 * 로그인과 회원수정의 현재 비밀번호를 검사하며 새 비밀번호 정책은 적용하지 않는다.
 * @param mixed $value 검증할 현재 비밀번호. 공백은 보존하며 빈 문자열과 NUL은 허용하지 않는다.
 * @return bool 비어 있지 않은 72바이트 이하의 유효한 문자열이면 true, 아니면 false.
 */
function isValidExistingPassword(mixed $value): bool
{
	return is_string($value) && $value !== ''
		&& strlen($value) <= 72 && !str_contains($value, "\0");
}

/**
 * 가입 중복 확인과 인증에 필요한 회원을 조회한다. 조회 컬럼은 서버에서 지정한다.
 * @param \App\Database\Sqlite\SqlBuilder $builder 회원 조회 SQL을 생성하는 객체.
 * @param \App\Database\Sqlite\Database $database SQL을 실행하는 객체. SQLite 연결을 사용한다.
 * @param string $memberId 조회할 회원의 이메일 아이디.
 * @param array $columns 서버 코드에서 지정한 조회 컬럼 목록. 기본값은 mem_id, password, mem_type이다.
 * @return array 조회 성공 여부와 회원 정보 또는 DB 오류 정보. 회원이 없으면 member는 null이다.
 */
function findMemberById(
	$builder,
	$database,
	string $memberId,
	array $columns = ['mem_id', 'password', 'mem_type']
): array {
	$sql = $builder->buildSelect(
		'member',
		array_fill_keys($columns, null),
		['mem_id' => $memberId],	// 회원 조회와 본인 식별에 사용할 이메일 아이디
		['limit' => 1]				// 아이디에 해당하는 회원 한 건만 조회하도록 제한
	);
	$memberSelectResult = $database->select('member', $sql);

	// DB 실행 실패를 회원 부재와 구분하여 서비스에 전달한다.
	if (($memberSelectResult['response']['header']['resultMsg'] ?? null) !== 'OK') {
		return [
			'success' => false,										// 호출 측에서 후속 처리 진행 여부를 판단할 성공 여부
			'code' => 'DATABASE_ERROR',								// 클라이언트와 호출 측에서 처리 결과를 구분할 식별 코드
			'message' => '회원정보 확인 중 오류가 발생했습니다.',	// 사용자에게 안내할 처리 결과 또는 실패 사유
			'status' => 500,										// 공통 후처리에서 HTTP 응답 상태로 사용할 코드
		];
	}

	return [
		'success' => true,															// 호출 측에서 후속 처리 진행 여부를 판단할 성공 여부
		'member' => $memberSelectResult['response']['body']['items'][0] ?? null,	// 인증과 권한 검사에 사용할 조회 회원 정보이며 미존재 시 null
	];
}

/**
 * 요청값이 아닌 DB 회원 역할을 기준으로 서비스 접근 권한을 확인한다.
 * @param array|null $member DB에서 조회한 현재 회원 정보. mem_type을 역할 판단에 사용한다.
 * @param array $allowedRoles 서비스에서 허용한 역할 목록. 빈 목록이면 접근을 거부한다.
 * @return bool 회원의 역할이 user 또는 admin이며 허용 목록에 포함되면 true, 아니면 false.
 */
function isMemberAuthorized(?array $member, array $allowedRoles): bool
{
	$role = $member['mem_type'] ?? null;
	return in_array($role, ['user', 'admin'], true)
		&& in_array($role, $allowedRoles, true);
}

