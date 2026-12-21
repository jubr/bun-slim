use bun_jsc::{JSGlobalObject, JSValue, JsError};
use bun_removable_features::Feature;

/// What `--variant` of the build adds to each "this executable doesn't include" message. Empty without it.
const VARIANT_NOTICE: &str = match option_env!("BUN_SLIM_VARIANT_NOTICE") {
    Some(notice) => notice,
    None => "",
};

/// [`VARIANT_NOTICE`] behind a message that does not end with a period.
pub(crate) const VARIANT_SUFFIX: &str = if VARIANT_NOTICE.is_empty() {
    ""
} else {
    const_format::concatcp!(". ", VARIANT_NOTICE)
};

#[unsafe(no_mangle)]
extern "C" fn Bun__variantNotice(length: &mut usize) -> *const u8 {
    *length = VARIANT_NOTICE.len();
    VARIANT_NOTICE.as_ptr()
}

unsafe extern "C" {
    safe fn Bun__throwForRemovedFeature(global: &JSGlobalObject, feature: u16) -> JSValue;
    safe fn Bun__createStandInForRemovedInstance(
        global: &JSGlobalObject,
        constructor: JSValue,
    ) -> JSValue;
}

pub(crate) fn stand_in_for_removed_instance(
    global: &JSGlobalObject,
    constructor: JSValue,
) -> JSValue {
    Bun__createStandInForRemovedInstance(global, constructor)
}

pub(crate) fn throw_for_removed_feature(global: &JSGlobalObject, feature: Feature) -> JsError {
    Bun__throwForRemovedFeature(global, feature.index());
    JsError::Thrown
}
