const boardMessageElement = document.getElementById("board-status");	// 로딩 안내, 전체 글 수, 빈 목록 안내, 오류를 표시하는 영역이다.
const boardQueryParams = new URLSearchParams(window.location.search);	// 처음 화면을 열었을 때 주소의 쿼리 값을 읽는다.

export const boardPageElement = document.getElementById("board-view");				// PHP가 전달한 CSRF 토큰과 수정 모드를 읽는 게시판 요소다.
export const boardRenderTarget = document.getElementById("board-result");			// Handlebars가 만든 현재 화면의 HTML을 넣는 영역이다.
export const { csrfToken } = boardPageElement.dataset;
export const boardId = boardQueryParams.get("board_id") ?? "free";					// 게시판을 생략한 주소는 자유 게시판을 사용한다.
export const postId = boardQueryParams.get("idx");									// 상세·수정 화면에서 사용할 글 번호다. 주소에 번호가 없으면 null이다.

/**
 * 현재 게시판에서 이동할 화면 주소를 만든다.
 * @param {string} file 확장자를 제외한 PHP 화면 파일명
 * @param {Record<string, string|number>} [query] 글 번호나 페이지 번호 등 추가 쿼리 값
 * @returns {string} 쿼리 값이 인코딩된 게시판 화면 주소
 */
export function viewUrl(file, query = {}) {
	return `/views/board/${file}.php?${new URLSearchParams({ board_id: boardId, ...query })}`;
}

/**
 * 현재 주소의 page 쿼리에서 요청할 목록 페이지 번호를 읽는다.
 * @returns {number} 양의 안전한 정수 페이지 번호. 유효한 값이 없으면 1
 */
export function requestedPage() {
	const page = Number(new URLSearchParams(window.location.search).get("page")); // 쿼리의 문자열을 페이지 계산에 사용할 숫자로 바꾼다.
	return Number.isSafeInteger(page) && page > 0 ? page : 1;
}

/**
 * 게시판 안내 문구와 오류 표시를 갱신한다.
 * @param {string} message 표시할 문구. 빈 문자열이면 안내 영역을 숨긴다.
 * @param {boolean} [isError=false] 오류 색상을 적용할지 여부
 */
export function setBoardMessage(message, isError = false) {
	boardMessageElement.textContent = message;
	boardMessageElement.classList.toggle("text-danger", isError);
	boardMessageElement.hidden = message === "";
}

/**
 * JSON 해석 중 글 번호에 사용할 값을 정한다.
 * @param {string} key 현재 JSON 필드명
 * @param {*} value JSON 파서가 해석한 필드 값
 * @param {{source: string}} [context] 지원하는 브라우저가 제공하는 원본 JSON 숫자 문맥
 * @returns {*} 식별자 문자열, 정밀도를 보장할 수 없으면 null, 그 외에는 원래 값
 */
function parseBoardNumber(key, value, context) {
	// JSON으로 받은 SQLite 식별자를 정밀도 손실 없이 문자열로 읽는다.
	if (key === "idx" && typeof value === "number") {
		return context?.source ?? (Number.isSafeInteger(value) ? String(value) : null); // 원본 숫자 문자열을 우선 사용한다. 원본이 없으면 안전한 정수만 변환한다.
	}
	return value;
}

/**
 * 게시판 API에 요청하고 성공한 응답의 데이터를 반환한다.
 * @param {string} path 호출할 API 경로 또는 폼의 제출 주소
 * @param {FormData|URLSearchParams} [body] POST로 전송할 값. 생략하면 GET으로 조회한다.
 * @returns {Promise<object>} API 응답의 data 필드
 * @throws {Error} 통신, JSON 해석, API 처리 중 발생한 오류 안내
 */
export async function requestBoard(path, body) {
	let httpResponse; // httpResponse는 HTTP 상태를, responseBody는 API 성공 여부와 데이터를 담는다.
	let responseBody;

	try {
		// 본문을 전달하면 POST로 보내고, 생략하면 fetch의 기본 메서드인 GET을 사용한다.
		httpResponse = await fetch(path, body ? { method: "POST", body } : undefined);
		responseBody = JSON.parse(await httpResponse.text(), parseBoardNumber); // 본문을 문자열로 읽어 JSON 변환 함수에서 글 번호의 정밀도를 보존한다.
	} catch {
		throw new Error("게시판에 요청하지 못했습니다. 잠시 후 다시 시도해 주세요.");
	}

	// HTTP 상태와 API의 success가 모두 성공일 때 데이터를 사용한다.
	if (!httpResponse.ok || !responseBody?.success) {
		throw new Error(responseBody?.message ?? "게시판 요청을 처리하지 못했습니다.");
	}

	return responseBody.data;
}

/**
 * 현재 주소의 글 번호로 상세 또는 수정 양식에 필요한 게시글을 조회한다.
 * @returns {Promise<object>} 상세 API 응답의 item에 담긴 게시글
 */
export async function requestBoardPost() {
	// idx를 비워 전달하면 서버가 글 번호 누락을 입력 오류로 처리한다.
	const postQueryParams = new URLSearchParams({ board_id: boardId, idx: postId ?? "" });
	const { item: boardPost } = await requestBoard(`/board/list?${postQueryParams}`); // item에는 제목, 본문, 등록일, 수정 가능 여부가 들어 있다.
	return boardPost;
}

/**
 * 템플릿을 준비하고 해당 화면의 초기 조회를 실행한다.
 * @param {function(function(object): void): Promise<void>} loadBoardPage 렌더링 함수를 받아 화면을 초기화하는 함수
 */
export async function initializeBoardPage(loadBoardPage) {
	try {
		const boardTemplateElement = document.getElementById("board-template"); // 현재 PHP 화면에 선언된 Handlebars 템플릿을 찾는다.
		if (!window.Handlebars || !boardTemplateElement) {
			throw new Error("게시판 화면을 준비하지 못했습니다.");
		}

		// 현재 게시판 화면에서 사용할 렌더링 함수를 준비한다.
		const renderBoardTemplate = window.Handlebars.compile(boardTemplateElement.textContent);
		await loadBoardPage((viewData) => {
			boardRenderTarget.innerHTML = renderBoardTemplate(viewData); // viewData는 해당 화면이 템플릿에 전달한 데이터다.
		});
	} catch (error) {
		setBoardMessage(error.message, true); // 조회나 템플릿 준비 중 발생한 오류를 화면에 표시한다.
	}
}
