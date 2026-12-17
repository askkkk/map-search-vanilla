import * as boardCommon from "./common.js";

/**
 * 현재 페이지를 중심으로 템플릿에 넘길 페이지 링크 목록을 만든다.
 * @param {number} page 현재 표시하는 페이지 번호
 * @param {number} pageCount 목록의 전체 페이지 수
 * @returns {Array<{url: string, label: string, active: boolean}>} 주소·문구·현재 여부를 담은 링크 목록
 */
function buildPageLinks(page, pageCount) {
	// 한 페이지에 모두 표시되면 페이지 이동 영역을 숨길 수 있도록 빈 목록을 반환한다.
	if (pageCount <= 1) return [];

	const paginationLinks = []; // 이전 링크, 숫자 링크, 다음 링크가 출력 순서대로 담긴다.
	// number는 이동할 페이지다. label을 생략하면 페이지 번호를 링크 문구로 쓴다.
	const addPageLink = (number, label = String(number)) => {
		paginationLinks.push({ url: boardCommon.viewUrl("list", { page: number }), label, active: number === page });
	};

	const firstPageNumber = Math.max(1, Math.min(page - 2, pageCount - 4)); // firstPageNumber와 lastPageNumber는 최대 다섯 개의 숫자 링크를 표시할 범위다.
	const lastPageNumber = Math.min(firstPageNumber + 4, pageCount);

	// 첫 페이지에서는 이전 링크를 생략한다.
	if (page > 1) addPageLink(page - 1, "이전");
	// number는 화면에 링크로 추가할 각 페이지 번호다.
	for (let number = firstPageNumber; number <= lastPageNumber; number++) addPageLink(number);
	// 마지막 페이지에서는 다음 링크를 생략한다.
	if (page < pageCount) addPageLink(page + 1, "다음");

	return paginationLinks;
}

/**
 * 현재 URL의 페이지 번호를 읽어 게시판 목록을 표시한다.
 * 페이지 링크를 누르면 브라우저가 href 주소로 이동해 이 함수를 다시 실행한다.
 * @param {function(object): void} renderBoardContent 목록 행과 페이지 링크를 그리는 함수
 */
async function showList(renderBoardContent) {
	const requestedPage = boardCommon.requestedPage();
	const listQuery = new URLSearchParams({
		board_id: boardCommon.boardId,
		page: requestedPage,
	});
	const writeLink = document.getElementById("board-write");

	// 응답을 기다리는 동안 글쓰기 화면에서 돌아올 페이지는 현재 URL을 기준으로 한다.
	if (writeLink) {
		writeLink.href = boardCommon.viewUrl("form", { page: requestedPage });
	}

	// 보조 기술에 목록 영역을 갱신 중이라고 알린다.
	boardCommon.boardRenderTarget.setAttribute("aria-busy", "true");
	boardCommon.setBoardMessage("목록을 불러오는 중입니다.");

	try {
		const { items, total, page, page_count: pageCount } =
			await boardCommon.requestBoard(`/board/list?${listQuery}`);

		// 요청한 페이지가 범위를 벗어날 수 있으므로, 돌아올 링크에는 서버가 돌려준 페이지를 쓴다.
		if (writeLink) {
			writeLink.href = boardCommon.viewUrl("form", { page });
		}

		if (items.length === 0) {
			boardCommon.boardRenderTarget.replaceChildren();
			boardCommon.setBoardMessage("등록된 게시글이 없습니다.");
			return;
		}

		// 글 번호가 있는 행에 상세 링크를 만들고, 목록으로 돌아갈 페이지를 함께 전달한다.
		const rows = items.map((post) => ({
			idx: post.idx ?? "—",
			title: post.title,
			regDate: post.reg_date,
			detailUrl: post.idx
				? boardCommon.viewUrl("detail", { idx: post.idx, page })
				: null,
		}));

		renderBoardContent({ rows, pages: buildPageLinks(page, pageCount) });
		boardCommon.setBoardMessage(`전체 ${total}건`);
	} catch (error) {
		boardCommon.setBoardMessage(error.message, true);
	} finally {
		// 조회에 실패하거나 빈 목록으로 끝나도 갱신 중 상태를 해제한다.
		boardCommon.boardRenderTarget.removeAttribute("aria-busy");
	}
}

boardCommon.initializeBoardPage(showList);
