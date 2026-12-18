import { loadMemberSession, savePropertyFavorite } from "./map-api.js";
import { updateDetailFavorite, setDetailFavoritePending } from "./property-detail.js";
import { updateClusterFavorite } from "./property-list.js";
import { isFavoritePending, setFavoritePending, showActionStatus } from "./property-list-view.js";
import { updateFavorite } from "./property-search.js";

/**
 * 같은 건물에 대한 요청을 하나만 유지하며 관심 등록 또는 해제를 요청한다.
 * @param {Object} item 목록 또는 상세에서 관심 버튼을 누른 건물의 원본 행
 * @returns {Promise<void>} 서버 응답 또는 오류를 처리하고 버튼 상태를 갱신한 뒤 완료
 */
export async function toggleFavorite(item) {
	const { idx } = item;
	const wasFavorite = item.is_favorite === true;
	// 목록과 상세가 같은 건물에 대해 동시에 요청을 보내지 않게 한다.
	if (isFavoritePending(idx)) {
		return;
	}

	setFavoritePending(idx, true);
	setDetailFavoritePending(idx, { wasFavorite, pending: true });
	showActionStatus("");

	try {
		const { csrf_token: csrfToken } = await loadMemberSession();
		// 로그인 세션을 더 이상 사용할 수 없으면 로그인 페이지로 이동한다.
		if (!csrfToken) {
			window.location.assign("./views/member/login.php");
			return;
		}

		const { is_favorite: isFavorite } = await savePropertyFavorite(idx, wasFavorite, csrfToken);
		applyFavoriteChange(item, isFavorite);
	} catch {
		showActionStatus("관심 상태를 변경하지 못했습니다. 다시 시도해 주세요.", true);
	} finally {
		setFavoritePending(idx, false);
		setDetailFavoritePending(idx, { wasFavorite, pending: false });
	}
}

/**
 * 서버가 확정한 관심 상태를 목록·상세·범위 조회에 전달하고 필요한 결과를 다시 읽는다.
 * @param {Object} item 관심 버튼을 눌렀을 때 표시한 건물 행
 * @param {boolean} isFavorite 서버가 확정한 관심 등록 여부
 * @returns {void}
 */
function applyFavoriteChange(item, isFavorite) {
	const { idx } = item;
	item.is_favorite = isFavorite;

	const focusedElement = document.activeElement;
	const listHadFocus = document.getElementById("property-list").contains(focusedElement);

	updateDetailFavorite(idx, isFavorite);
	updateClusterFavorite(idx, isFavorite);
	updateFavorite(idx, isFavorite);

	// 관심 필터로 선택한 카드가 사라지면 결과 영역에 키보드 초점을 돌려준다.
	if (listHadFocus && !focusedElement.isConnected) {
		document.getElementById("property-results").focus({ preventScroll: true });
	}
}
