const DEFAULT_TITLE = "물건 상세"; // 상세 조회 중이거나 소재지와 주소가 비어 있을 때 표시하는 기본 제목이다.
// 상세 표에 표시할 실제 테이블 컬럼을 스키마 순서대로 지정한다.
const DETAIL_COLUMNS = [
	"road_cd", "basement", "bon", "bu", "sigunumd_cd", "title", "addr", "faddr",
	"street", "b_nm", "b_usg", "etc_1", "etc_2", "lat", "lng",
];

/**
 * 테이블 컬럼 순서대로 상세 행을 만들고 빈 값에 대체 문구를 표시한다.
 * @param {Object} item 상세 API가 반환한 건물 정보
 * @returns {{column: string, value: string}[]} 상세 테이블의 컬럼명과 값
 */
function formatFields(item) {
	// 템플릿에 전달할 컬럼명과 표시값을 스키마 순서대로 모은다.
	const fields = [];
	// 상세 표에 표시하도록 지정한 컬럼을 순서대로 읽는다.
	for (const column of DETAIL_COLUMNS) {
		const value = item[column]; // 현재 컬럼의 원본 값을 응답에서 읽는다.
		// 복합키의 선행 0과 숫자 0을 원래 값대로 표시한다.
		const hasValue = value !== undefined && value !== null && value !== "";
		fields.push({ column, value: hasValue ? String(value) : "—" });
	}
	return fields;
}

/**
 * 현재 사이트에서 제공할 수 있는 사진을 표시용 배열로 변환한다.
 * @param {{src: string, alt?: string}[]} photos 순서대로 표시할 사진 경로와 대체 텍스트
 * @returns {{src: string, alt: string}[]} Carousel에 표시할 사진 목록
 */
function formatPhotos(photos) {
	// 입력 사진을 하나씩 검증해 표시 가능한 주소와 대체 텍스트를 모은다.
	const pictures = [];
	for (const photo of photos) {
		// 빈 경로와 형식이 잘못된 주소는 사진 없음으로 처리한다.
		if (!photo || typeof photo.src !== "string" || photo.src.trim() === "") {
			continue;
		}
		try {
			// 상대 사진 경로도 현재 페이지를 기준으로 절대 URL로 해석한다.
			const url = new URL(photo.src, window.location.href);
			// 현재 사이트의 이미지 파일과 같은 출처에서 만든 Blob URL을 사용한다.
			if (url.origin === window.location.origin && ["http:", "https:", "blob:"].includes(url.protocol)) {
				pictures.push({ src: url.href, alt: photo.alt || `물건 사진 ${pictures.length + 1}` });
			}
		} catch {
			continue;
		}
	}
	return pictures;
}

/** 물건 상세 모달과 사진, 관심 등록 상태를 표시한다. */
export class PropertyDetailView {
	/**
	 * Bootstrap 모달과 Handlebars 템플릿을 준비하고 버튼과 닫기 이벤트를 연결한다.
	 * @param {Object} options 화면 밖에서 처리하는 이벤트 함수
	 * @param {Function} options.onFavorite 관심 상태를 변경할 물건의 복합 식별자를 받는 함수
	 * @param {Function} options.onHide 닫는 물건의 복합 식별자를 받는 함수
	 */
	constructor({ onFavorite, onHide }) {
		// 상세 모달의 루트 요소와 본문을 그릴 Handlebars 템플릿을 찾는다.
		const element = document.getElementById("property-detail-modal");
		const template = document.getElementById("property-detail-template");
		this.modal = new window.bootstrap.Modal(element); // 열기와 닫기에 사용할 Bootstrap 모달 인스턴스를 보관한다.
		// 상세를 열 때마다 본문을 그릴 수 있도록 컴파일한 템플릿을 보관한다.
		this.renderTemplate = window.Handlebars.compile(template.textContent);
		// 제목, 스크롤 본문, 로딩·오류 안내, 상세 내용, 관심 버튼의 요소를 보관한다.
		this.title = document.getElementById("property-detail-title");
		this.body = element.querySelector(".modal-body");
		this.message = document.getElementById("property-detail-message");
		this.content = document.getElementById("property-detail-content");
		this.favoriteButton = document.getElementById("property-detail-favorite");
		// 관심 상태 변경과 닫힐 때의 상세 조회 취소를 외부 콜백에 맡긴다.
		this.onFavorite = onFavorite;
		this.onHide = onHide;
		this.activeIdx = null;			// 화면에 열린 물건의 응답만 반영한다. 닫힌 상태의 식별자는 null이다.
		this.trigger = null;			// 모달을 닫을 때 키보드 포커스를 돌려줄 요소를 기억한다.
		this.carouselElement = null;	// 사진이 여러 장일 때 만든 Carousel 요소를 닫거나 본문을 교체할 때 정리한다.

		this.favoriteButton.addEventListener("click", this.handleFavoriteClick.bind(this));
		element.addEventListener("hide.bs.modal", this.handleHide.bind(this));
		element.addEventListener("hidden.bs.modal", this.restoreFocus.bind(this));
	}

	/**
	 * 선택한 물건의 로딩 상태를 표시하고 모달을 연다.
	 * @param {string} idx 선택한 물건의 복합 식별자
	 * @param {HTMLElement|null} trigger 모달을 닫으면 포커스를 돌려줄 카드 버튼 또는 마커
	 */
	open(idx, trigger) {
		this.activeIdx = idx;
		this.trigger = trigger;
		this.disposeCarousel();
		this.title.textContent = DEFAULT_TITLE;
		this.content.replaceChildren();
		this.content.hidden = true;
		this.message.hidden = false;
		this.message.classList.remove("text-danger");
		this.message.textContent = "물건 상세 정보를 불러오는 중입니다.";
		this.favoriteButton.disabled = true;
		this.favoriteButton.removeAttribute("aria-disabled");
		this.favoriteButton.textContent = "관심추가";
		this.body.scrollTop = 0;
		this.modal.show(trigger);
	}

	/**
	 * 현재 선택한 물건의 소재지, 사진, 상세 행과 관심 등록 상태를 표시한다.
	 * @param {string} idx 응답 대상 물건의 복합 식별자
	 * @param {Object} item 상세 API가 반환한 건물 정보
	 * @param {boolean} favoritePending 이 물건의 관심 상태 변경 요청이 진행 중인지 여부
	 * @param {{src: string, alt?: string}[]} photos 사진의 경로와 대체 텍스트
	 */
	render(idx, item, favoritePending = false, photos = []) {
		// 모달이 닫혔거나 다른 물건을 선택하면 이전 응답을 표시하지 않는다.
		if (idx !== this.activeIdx) {
			return;
		}
		// 표시 가능한 사진을 추린다. 이전·다음 버튼과 Carousel은 두 장 이상일 때 사용한다.
		const pictures = formatPhotos(photos);
		const hasMultiplePhotos = pictures.length > 1;
		this.disposeCarousel();
		// 제목에는 소재지(faddr)를 우선하고 비어 있으면 주소와 기본 제목을 순서대로 사용한다.
		this.title.textContent = item.faddr || item.addr || DEFAULT_TITLE;
		this.content.innerHTML = this.renderTemplate({ fields: formatFields(item), photos: pictures, hasMultiplePhotos });
		this.message.hidden = true;
		this.content.hidden = false;
		this.setFavoriteState(idx, item.is_favorite, favoritePending);

		if (hasMultiplePhotos) {
			this.carouselElement = this.content.querySelector(".carousel");
			// 자동 재생을 끄고 이전·다음 버튼과 스와이프로 사진을 넘긴다.
			new window.bootstrap.Carousel(this.carouselElement, { interval: false, pause: false });
		}
	}

	/**
	 * 현재 물건의 상세 조회가 실패한 경우 결과 대신 오류를 표시한다.
	 * @param {string} idx 조회에 실패한 물건의 복합 식별자
	 * @param {string} message 사용자가 볼 실패 안내
	 */
	showError(idx, message) {
		// 이미 닫거나 교체한 물건의 오류는 표시하지 않는다.
		if (idx !== this.activeIdx) {
			return;
		}
		this.disposeCarousel();
		this.content.hidden = true;
		this.favoriteButton.disabled = true;
		this.favoriteButton.removeAttribute("aria-disabled");
		this.message.hidden = false;
		this.message.classList.add("text-danger");
		this.message.textContent = message;
	}

	/**
	 * 상세 조회를 마친 물건의 관심 버튼에 다음 동작을 표시한다.
	 * @param {string} idx 대상 물건의 복합 식별자
	 * @param {boolean|undefined} isFavorite 현재 회원의 관심 등록 여부
	 * @param {boolean} favoritePending 현재 물건의 관심 상태 변경 요청 진행 여부
	 */
	setFavoriteState(idx, isFavorite, favoritePending) {
		// 상세가 표시된 물건의 버튼만 활성화할 수 있다.
		if (idx !== this.activeIdx || this.content.hidden) {
			return;
		}
		this.favoriteButton.textContent = isFavorite === true ? "관심삭제" : "관심추가";
		this.favoriteButton.disabled = false;
		// 요청 중에도 키보드 포커스를 유지할 수 있게 aria-disabled로 상태를 표시한다.
		this.favoriteButton.setAttribute("aria-disabled", String(favoritePending));
	}

	/** 활성 물건의 관심 상태 변경을 요청한다. */
	handleFavoriteClick() {
		// 상세 로딩과 관심 요청이 끝나기 전에는 버튼 동작을 막는다.
		if (this.activeIdx !== null && !this.favoriteButton.disabled
			&& this.favoriteButton.getAttribute("aria-disabled") !== "true") {
			this.onFavorite(this.activeIdx);
		}
	}

	/** 모달을 닫기 시작하면 활성 물건을 해제하고 조회 취소를 요청한다. */
	handleHide() {
		const idx = this.activeIdx; // 활성 상태를 비우기 전에 조회 취소에 전달할 복합 식별자를 저장한다.
		this.activeIdx = null;
		this.disposeCarousel();
		if (idx !== null) {
			this.onHide(idx);
		}
	}

	/** 모달을 열었던 요소로 포커스를 돌리고 요소가 사라졌으면 목록 또는 지도로 옮긴다. */
	restoreFocus() {
		const trigger = this.trigger; // 참조를 비우기 전에 포커스를 돌려줄 원래 요소를 가져온다.
		this.trigger = null;
		if (trigger && trigger !== document.body && trigger.isConnected && trigger.getClientRects().length > 0) {
			trigger.focus({ preventScroll: true });
			return;
		}
		// 목록 영역을 찾고 원래 요소가 목록의 물건 선택 버튼인지 확인한다.
		const propertyResults = document.getElementById("property-results");
		const openedFromList = trigger && trigger.matches("[data-property-select]");
		// 목록에서 열었고 목록 영역이 보이면 그곳에 포커스를 둔다. 그 외에는 지도를 사용한다.
		const fallback = openedFromList && propertyResults.getClientRects().length > 0
			? propertyResults
			: document.getElementById("map");
		fallback.focus({ preventScroll: true });
	}

	/** 표시한 사진 Carousel의 이벤트와 인스턴스를 정리한다. */
	disposeCarousel() {
		// 현재 참조를 비우고 제거할 요소에 연결된 인스턴스만 정리한다.
		const element = this.carouselElement;
		this.carouselElement = null;
		if (!element) {
			return;
		}
		// 저장한 요소에서 정리할 Bootstrap Carousel 인스턴스를 가져온다.
		const carousel = window.bootstrap.Carousel.getInstance(element);
		// 사진 전환 중이면 Bootstrap의 전환 완료 콜백이 끝난 뒤 정리한다.
		if (element.querySelector(".carousel-item-next, .carousel-item-prev")) {
			/** 사진 전환이 끝난 Carousel 인스턴스를 정리한다. */
			function disposeAfterSlide() {
				carousel.dispose();
			}
			element.addEventListener("slid.bs.carousel", disposeAfterSlide, { once: true });
		} else {
			carousel.dispose();
		}
	}
}
