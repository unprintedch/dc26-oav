<?php
declare(strict_types=1);

add_action('init', function (): void {

    register_block_style('core/list', [
        'name'  => 'check',
        'label' => __('Liste avec coches', 'dc26-oav'),
    ]);

    register_block_style('core/heading', [
        'name'  => 'badge-title',
        'label' => __('Badge titre', 'dc26-oav'),
    ]);

    register_block_style('core/details', [
        'name'  => 'big-details',
        'label' => __('Grand accordéon', 'dc26-oav'),
    ]);

    register_block_style('core/table', [
        'name'  => 'narrow-last-col',
        'label' => __('Dernière colonne étroite', 'dc26-oav'),
    ]);

    register_block_style('core/page-list', [
        'name'  => 'sitemap',
        'label' => __('Plan du site', 'dc26-oav'),
    ]);

    register_block_style('core/group', [
        'name'  => 'frosted',
        'label' => __('Givré', 'dc26-oav'),
    ]);

    register_block_style('core/cover', [
        'name'  => 'frosted',
        'label' => __('Givré', 'dc26-oav'),
    ]);
});

/**
 * La palette enregistrée par le Site Editor (styles globaux en base) remplace
 * celle de theme.json : on y garantit la présence des couleurs ajoutées au
 * thème après coup (ici « gold »), sans toucher à la base de données.
 */
add_filter('wp_theme_json_data_user', function (WP_Theme_JSON_Data $theme_json): WP_Theme_JSON_Data {
    $data    = $theme_json->get_data();
    $palette = $data['settings']['color']['palette']['theme'] ?? null;
    if (!is_array($palette)) {
        return $theme_json;
    }
    foreach ($palette as $color) {
        if (($color['slug'] ?? '') === 'gold') {
            return $theme_json;
        }
    }
    $palette[] = ['color' => '#e3b648', 'name' => 'Gold', 'slug' => 'gold'];
    return $theme_json->update_with([
        'version'  => $data['version'] ?? 3,
        'settings' => ['color' => ['palette' => ['theme' => $palette]]],
    ]);
});

// Échappe une valeur TEXT pour l'inclure dans un fichier .ics (RFC 5545 §3.3.11).
// Sans ça, une virgule dans SUMMARY/LOCATION (ex: adresse "Rue X, Lausanne")
// casse le parsing et Calendar.app / Outlook rejettent le fichier.
function dc26_oav_escape_ics_string(string $string): string
{
    $string = str_replace('\\', '\\\\', $string);
    $string = preg_replace('/([,;])/', '\\\\$1', $string);
    $string = str_replace(["\r\n", "\n", "\r"], '\\n', $string);
    return $string;
}

// Endpoint .ics — ?dc26-ics=POST_ID
add_action('template_redirect', function (): void {
    $post_id = filter_input(INPUT_GET, 'dc26-ics', FILTER_VALIDATE_INT);
    if (!$post_id) {
        return;
    }

    $post = get_post($post_id);
    if (!$post || !is_user_logged_in() && $post->post_status !== 'publish') {
        wp_die('Événement introuvable.', 404);
    }

    $date_raw = get_field('date', $post_id, false); // Ymd
    if (!$date_raw) {
        wp_die('Aucune date définie.', 404);
    }

    // get_the_title() renvoie des entités HTML (&#8217; …) : les décoder, sinon
    // elles s'affichent telles quelles dans l'agenda de l'utilisateur.
    $titre   = html_entity_decode(wp_strip_all_tags(get_the_title($post_id)), ENT_QUOTES | ENT_HTML5, 'UTF-8');
    $heure   = get_field('heure', $post_id) ?: '';
    $adresse = get_field('adresse', $post_id) ?: '';
    $url     = get_permalink($post_id);

    $date_obj = DateTime::createFromFormat('Ymd', $date_raw, new DateTimeZone('Europe/Zurich'));

    // Parse heure
    $has_time = false;
    if ($heure && preg_match('/(\d{1,2})[h:.](\d{2})/i', $heure, $m)) {
        $date_obj->setTime((int) $m[1], (int) $m[2]);
        $has_time = true;
    }

    if ($has_time) {
        $dtstart = $date_obj->format('Ymd\THis');
        $end_obj = clone $date_obj;
        $end_obj->modify('+2 hours');
        $dtend   = $end_obj->format('Ymd\THis');
        $tzid    = 'TZID=Europe/Zurich:';
    } else {
        $dtstart = $date_obj->format('Ymd');
        $end_obj = clone $date_obj;
        $end_obj->modify('+1 day');
        $dtend   = $end_obj->format('Ymd');
        $tzid    = 'VALUE=DATE:';
    }

    $uid  = $post_id . '-' . $date_raw . '@oav.ch';
    $now  = gmdate('Ymd\THis\Z');
    // Nom de fichier strictement ASCII : sanitize_title() laisse des « %c2%b7 »
    // (ex. « avocat·e »), ce qui fait perdre l'extension .ics sous Windows.
    $slug = trim((string) preg_replace('/[^a-z0-9]+/', '-', strtolower(remove_accents($titre))), '-');
    $slug = trim(substr($slug, 0, 80), '-');
    if ('' === $slug) {
        $slug = 'evenement';
    }

    $ics = implode("\r\n", [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//OAV//OAV Events//FR',
        'CALSCALE:GREGORIAN',
        'METHOD:PUBLISH',
        'BEGIN:VEVENT',
        'UID:' . $uid,
        'DTSTAMP:' . $now,
        'DTSTART;' . $tzid . $dtstart,
        'DTEND;' . $tzid . $dtend,
        'SUMMARY:' . dc26_oav_escape_ics_string($titre),
        'LOCATION:' . dc26_oav_escape_ics_string($adresse),
        'URL:' . $url,
        'END:VEVENT',
        'END:VCALENDAR',
        '',
    ]);

    header('Content-Type: text/calendar; charset=utf-8');
    header('Content-Disposition: attachment; filename="' . $slug . '.ics"');
    header('Cache-Control: no-cache, no-store');
    echo $ics;
    exit;
});
