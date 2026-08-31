# Corporate Website - Engineering Firm

> A single-page corporate site for an engineering contractor: services, project portfolio, field gallery and a contact form, with a small PHP admin panel behind it.
>
> *Muhendislik firmasi icin tek sayfa kurumsal site - proje vitrini, saha galerisi, iletisim formu ve yonetim paneli.*

![PHP](https://img.shields.io/badge/PHP-8-777BB4?style=flat-square&logo=php&logoColor=white)
![JavaScript](https://img.shields.io/badge/JS-vanilla-F7DF1E?style=flat-square&logo=javascript&logoColor=black)
![Apache](https://img.shields.io/badge/Apache-.htaccess-D22128?style=flat-square&logo=apache&logoColor=white)

## What it does

| Page / file | Purpose |
|---|---|
| `index.html` | Single-page site - hero, services, references, contact |
| `projeler.html` | Project portfolio |
| `sahadan-kareler.html` | Field photo gallery |
| `contact.php` | Contact form handler with server-side validation |
| `api.php` | JSON endpoint feeding dynamic sections |
| `admin.php` | Admin panel for editing content |
| `config.php` | Configuration, read from environment |
| `.htaccess` | Clean URLs, security headers, caching rules |

Built with no framework and no build step - plain PHP, vanilla JS and hand-written CSS. For a brochure site that a non-developer has to be able to host anywhere, that is a feature: there is nothing to compile and nothing to keep up to date.

## Running it

**Requirements:** PHP 8+

```bash
git clone https://github.com/<user>/php-corporate-website.git
cd php-corporate-website
cp .env.example .env
php -S localhost:8000
```

## A note on this repository

Portfolio version. Company branding, contact details, reference photographs, the database schema with real records and all credentials have been removed. Configuration values are `CHANGE_ME` placeholders.
