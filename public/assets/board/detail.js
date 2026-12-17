import * as boardCommon from "./common.js";

/**
 * 게시글을 조회해 표시하고 작성자의 삭제 동작을 연결한다.
 * @param {function(object): void} renderBoardContent 게시글과 수정 링크를 템플릿에 전달하는 함수
 */
async function showDetail(renderBoardContent) {
	const page = boardCommon.requestedPage(); // page는 이전에 보던 목록 페이지다. listUrl은 조회 실패 시에도 쓸 복귀 주소다.
	const listUrl = boardCommon.viewUrl("list", { page });
	document.getElementById("board-back").href = listUrl;

	const boardPostDetail = await boardCommon.requestBoardPost(); // 상세 API의 item에서 제목, 등록일, 본문, 수정 가능 여부를 읽는다.
	// 현재 회원이 작성자이면 수정 주소를 만들고 템플릿에 수정·삭제 버튼을 표시한다.
	const editUrl = boardPostDetail.can_edit === true
		? boardCommon.viewUrl("form", { idx: boardCommon.postId, page })
		: null;

	renderBoardContent({ ...boardPostDetail, editUrl }); // 게시글과 작성자용 수정 주소를 템플릿에 넘긴 뒤 로딩 안내를 지운다.
	boardCommon.setBoardMessage("");

	// 작성자에게 표시된 삭제 버튼을 찾는다.
	const deletePostButton = boardCommon.boardRenderTarget.querySelector("#board-delete");
	if (!deletePostButton) return;

	deletePostButton.addEventListener("click", async () => {
		// 삭제를 확인한 뒤에만 서버로 요청한다.
		if (!window.confirm("게시글을 삭제하시겠습니까?")) return;

		// 삭제 API가 받는 게시판 번호, 글 번호, CSRF 토큰을 요청 본문에 담는다.
		const deletePostBody = new URLSearchParams({ board_id: boardCommon.boardId, idx: boardCommon.postId, csrf_token: boardCommon.csrfToken });
		deletePostButton.disabled = true; // 응답을 기다리는 동안 중복 클릭을 막는다.

		try {
			await boardCommon.requestBoard("/board/delete", deletePostBody); // 삭제가 성공하면 이전 목록 페이지로 돌아간다.
			window.location.assign(listUrl);
		} catch (error) {
			boardCommon.setBoardMessage(error.message, true); // error에 담긴 삭제 실패 메시지를 표시하고 버튼을 다시 활성화한다.
			deletePostButton.disabled = false;
		}
	});
}

boardCommon.initializeBoardPage(showDetail); // 현재 PHP 화면에서 상세 조회와 작성자 조작 연결을 시작한다.
