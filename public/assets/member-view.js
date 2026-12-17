const $ = window.jQuery; // 회원 양식의 이벤트 연결과 AJAX 요청에 사용할 jQuery 참조다.

/**
 * 가입·수정 양식(Form)에 입력한 새 비밀번호의 길이와 확인 값 일치 여부를 검사한다.
 * @param {JQuery} form 입력을 검사할 회원 양식의 제이쿼리(jQuery) 객체
 * @returns {string} 입력 오류 안내. 확인 입력란이 없거나 검증을 통과하면 빈 문자열
 */
function getPasswordError(form) {
	// 새 비밀번호와 비교할 확인 입력값이다. 로그인과 현재 비밀번호 확인에는 이 입력란이 없어 undefined다.
	const confirmation = form.find('[name="password_confirm"]').val();
	if (confirmation === undefined) return "";

	// 새 비밀번호의 원문은 확인값 비교에 쓰고, UTF-8 바이트 수는 8~72바이트 제한을 검사하는 데 쓴다.
	const password = form.find('[name="password"]').val();
	const byteLength = new TextEncoder().encode(password).length;
	// UTF-8 인코딩(Encoding)의 바이트 수를 검사하고 널 문자(Null Character)가 포함된 값은 거부한다.
	if (byteLength < 8 || byteLength > 72 || password.includes("\0")) {
		return "비밀번호는 8~72바이트로 입력해 주세요.";
	}
	// 입력 실수를 방지하기 위해 비밀번호와 확인 값이 정확히 일치해야 한다.
	if (password !== confirmation) {
		return "비밀번호 확인 값이 일치하지 않습니다.";
	}
	return "";
}

/**
 * 회원 양식의 오류 영역을 열고 키보드 초점(Focus)을 옮겨 오류를 알린다.
 * @param {JQuery} form 오류 영역을 찾을 회원 양식의 제이쿼리(jQuery) 객체
 * @param {string} message 오류 영역에 표시할 문구
 * @returns {void}
 */
function showError(form, message) {
	form.find("[data-member-error]").text(message).prop("hidden", false).trigger("focus");
}

/**
 * 회원 양식의 기본 제출을 가로채 입력을 검사한 뒤 비동기 요청(Ajax Request)으로 제출한다.
 * @param {JQuery.Event} event 제출된 양식을 가리키는 제출 이벤트(Submit Event)
 * @returns {Promise<void>} 성공 이동 또는 오류 안내 처리가 끝나면 완료되는 작업
 */
async function submitMemberForm(event) {
	event.preventDefault();
	// 이벤트에서 제출된 양식을 얻고, 요청 중 중복 제출을 막을 버튼을 찾는다.
	const form = $(event.currentTarget);
	const submitButton = form.find('button[type="submit"]');
	// 제출 버튼이 잠겨 있으면 앞선 요청(Request)이 처리 중이므로 중복 제출을 막는다.
	if (submitButton.prop("disabled")) return;

	// 현재 비밀번호를 다시 확인해야 할 때 보여 줄 링크다. 새 요청 전에는 이전 안내를 숨긴다.
	const verifyLink = form.find("[data-member-verify-link]");
	form.find("[data-member-error]").prop("hidden", true);
	verifyLink.prop("hidden", true);
	// 새 비밀번호 검증을 통과하면 빈 문자열, 오류가 있으면 화면에 표시할 문구를 받는다.
	const validationError = getPasswordError(form);
	// 입력 오류는 화면에서 바로 표시해 API 호출 전에 수정할 수 있게 한다.
	if (validationError) {
		showError(form, validationError);
		return;
	}

	submitButton.prop("disabled", true);	// 입력을 통과하면 제출 버튼을 잠그고 양식 데이터를 전송할 준비를 한다.
	let result;							// AJAX 성공 본문 또는 실패 응답의 JSON을 저장해 이동과 오류 표시를 결정한다.
	try {
		// 양식의 요청 주소와 직렬화(Serialization)한 입력값을 POST로 보내 JSON 응답을 받는다.
		result = await $.ajax({
			url: form.attr("action"),
			method: "POST",
			data: form.serialize(),
			dataType: "json",
		});
		// API가 성공을 확인했을 때 양식에 지정된 완료 화면으로 이동한다.
		if (result?.success === true) {
			window.location.assign(form.attr("data-member-success"));
			return;
		}
	} catch (response) {
		result = response.responseJSON; // 실패 응답(Response)에 담긴 JSON을 읽어 서버가 알려 준 오류 사유를 사용한다.
	} finally {
		// 요청 결과와 상관없이 버튼을 다시 활성화해 실패한 입력을 수정하고 재시도할 수 있게 한다.
		submitButton.prop("disabled", false);
	}

	// 인증이 필요한 응답을 받으면 로그인 화면으로 이동해 세션(Session)을 다시 만든다.
	if (result?.code === "AUTHENTICATION_REQUIRED") {
		window.location.assign("/views/member/login.php");
		return;
	}
	// 현재 비밀번호 재확인이 필요하면 확인 화면으로 이동할 링크를 노출한다.
	if (result?.code === "PASSWORD_VERIFICATION_REQUIRED") {
		verifyLink.prop("hidden", false);
	}
	// 서버의 오류 안내를 우선 보여 주고 문구가 없으면 공통 실패 안내를 사용한다.
	showError(form, result?.message || "요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.");
}

// 완료 주소가 지정된 회원 양식에 공통 제출 이벤트 처리기(Event Handler)를 연결한다.
$("form[data-member-success]").on("submit", submitMemberForm);
