/**
 * 연속 호출 중 마지막 인자로만 함수를 실행한다.
 * @param {Function} callback 지연 실행할 함수
 * @param {number} delayMs 마지막 호출부터 기다릴 시간(ms)
 * @returns {Function & {cancel: Function}} 예약을 취소할 수 있는 지연 실행 함수
 */
export function debounce(callback, delayMs) {
	let timer;

	/**
	 * 기존 예약을 교체하고 마지막 호출의 인자를 전달한다.
	 * @param {...*} args 실행 함수에 전달할 값
	 * @returns {void}
	 */
	function debounced(...args) {
		window.clearTimeout(timer);
		timer = window.setTimeout(callback, delayMs, ...args);
	}

	debounced.cancel = () => window.clearTimeout(timer);
	return debounced;
}
