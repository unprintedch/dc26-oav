<?php
/**
 * Snow block template.
 *
 * @param array  $block      Block settings and attributes.
 * @param string $content    Inner HTML.
 * @param bool   $is_preview True in the block editor preview.
 * @param int    $post_id    Current post ID.
 * @param array  $context    Context from parent block.
 */

$logo = get_field('logo');
$logo_url = is_array($logo) && !empty($logo['url']) ? $logo['url'] : '';

$class_name = 'dc26-snow';
if ($logo_url) {
    $class_name .= ' dc26-snow--logo';
}
if (!empty($block['align'])) {
    $class_name .= ' align' . $block['align'];
}

if ($is_preview) : ?>
    <div class="dc26-snow-placeholder">
        <?php if ($logo_url) : ?>
            <img class="dc26-snow-placeholder__logo" src="<?php echo esc_url($logo_url); ?>" alt="">
        <?php endif; ?>
        <p>❄ Neige — s’affichera sur le site (dans la Couverture qui contient ce bloc, sinon sur toute la page)</p>
    </div>
<?php else : ?>
    <div class="<?php echo esc_attr($class_name); ?>"<?php echo $logo_url ? '' : ' aria-hidden="true"'; ?>>
        <?php if ($logo_url) : ?>
            <img class="dc26-snow__logo" src="<?php echo esc_url($logo_url); ?>" alt="OAV">
        <?php endif; ?>
    </div>
<?php endif;
