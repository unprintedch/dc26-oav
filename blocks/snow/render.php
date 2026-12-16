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

if ($is_preview) : ?>
    <div class="dc26-snow-placeholder">❄ Neige — s’affichera sur le site (sur la Couverture qui contient ce bloc, sinon sur toute la page)</div>
<?php else : ?>
    <div class="dc26-snow" aria-hidden="true"></div>
<?php endif;
