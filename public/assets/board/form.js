import * as boardCommon from "./common.js";

/**
 * 등록·수정 양식을 준비하고 제출 동작을 연결한다.
 * @param {function(object): void} renderBoardContent 저장 주소, 초기 입력값, 복귀 링크를 템플릿에 전달하는 함수
 */
async function showForm(renderBoardContent) {
	const isEditing = boardCommon.boardPageElement.hasAttribute("data-editing");	// PHP가 화면에 표시한 수정 모드 여부를 읽는다.
	const page = boardCommon.requestedPage();										// page는 이전에 보던 목록 페이지다. listUrl은 조회 실패 시에도 쓸 복귀 주소다.
	const listUrl = boardCommon.viewUrl("list", { page });
	document.getElementById("board-back").href = listUrl;

	const post = isEditing ? await boardCommon.requestBoardPost() : null; // 수정 양식에는 조회한 글을 사용하고, 등록 양식에는 빈 값을 준비한다.
	// 수정 화면을 주소로 직접 열어도 작성자가 일치할 때만 양식을 표시한다.
	if (isEditing && post.can_edit !== true) {
		throw new Error("작성자만 게시글을 수정할 수 있습니다.");
	}

	// action은 등록·수정 API 주소다. 글 번호는 수정 요청에만 포함한다.
	// 수정 시 기존 제목·본문을 채우고 취소하면 상세로 돌아간다. 등록 취소는 목록으로 이동한다.
	renderBoardContent({
		action: isEditing ? "/board/update" : "/board/register",
		boardId: boardCommon.boardId,
		csrfToken: boardCommon.csrfToken,
		idx: isEditing ? boardCommon.postId : null,
		title: post?.title ?? "",
		content: post?.content ?? "",
		cancelUrl: isEditing ? boardCommon.viewUrl("detail", { idx: boardCommon.postId, page }) : listUrl,
	});
	boardCommon.setBoardMessage("");

	const postForm = boardCommon.boardRenderTarget.querySelector("#board-form"); // 렌더링된 제출 양식과 저장 버튼, 제목·본문 입력란을 찾는다.
	const savePostButton = boardCommon.boardRenderTarget.querySelector("#board-save");
	const titleField = postForm.elements.namedItem("title");
	const contentField = postForm.elements.namedItem("content");

	// event의 기본 폼 제출을 막고, 현재 화면에서 검증과 API 호출을 처리한다.
	postForm.addEventListener("submit", async (event) => {
		event.preventDefault();
		if (savePostButton.disabled) return;

		const title = titleField.value; // title과 content는 제출할 때 입력란에서 읽은 최신 값이다.
		const content = contentField.value;

		// 제목이 공백뿐이거나 유니코드 코드 포인트 기준 200자를 넘으면 제출을 막는다.
		if (!title.trim() || Array.from(title).length > 200) {
			boardCommon.setBoardMessage("제목은 공백만 입력할 수 없으며 200자 이하여야 합니다.", true);
			titleField.focus();
			return;
		}

		// 본문이 공백뿐이거나 서버 기준인 UTF-8 100,000바이트를 넘으면 제출을 막는다.
		if (!content.trim() || new TextEncoder().encode(content).length > 100000) {
			boardCommon.setBoardMessage("본문을 입력해 주세요. 최대 100,000바이트까지 입력할 수 있습니다.", true);
			contentField.focus();
			return;
		}

		const savePostBody = new FormData(postForm);	// 제목·본문과 폼에 들어 있는 숨은 필드를 제출 본문으로 모은다.
		savePostButton.disabled = true;					// 저장 응답이 올 때까지 추가 제출을 막는다.
		boardCommon.setBoardMessage("");

		try {
			const { idx } = await boardCommon.requestBoard(postForm.action, savePostBody); // 양식의 action에 데이터를 전송한다. 응답의 idx는 저장한 글 번호다.
			// 글 번호를 사용할 수 있으면 상세로 이동하고, 없으면 목록으로 돌아간다.
			window.location.assign(idx ? boardCommon.viewUrl("detail", { idx, page }) : boardCommon.viewUrl("list"));
		} catch (error) {
			boardCommon.setBoardMessage(error.message, true); // error에 담긴 저장 실패 메시지를 표시하고 버튼을 다시 활성화해 입력을 유지한다.
			savePostButton.disabled = false;
		}
	});
}

boardCommon.initializeBoardPage(showForm); // 현재 PHP 화면에서 등록 또는 수정 양식을 준비한다.
