import React from 'react';
import { Helmet } from 'react-helmet-async';

export const SITE_URL = 'https://swamyslabs.vercel.app';
const DEFAULT_OG_IMAGE = `${SITE_URL}/ssi_logo.webp`;

export function toAbsoluteSiteUrl(value = '') {
    if (/^https?:\/\//i.test(value)) return value;
    return `${SITE_URL}${value.startsWith('/') ? value : `/${value}`}`;
}

const SEO = ({ title, description, keywords, canonicalUrl, canonicalPath, ogImage, noIndex = false, type = 'website' }) => {
    const fullTitle = title?.includes('Swamy Slabs') ? title : `${title} | Swamy Slabs`;
    const canonical = canonicalUrl || (canonicalPath ? toAbsoluteSiteUrl(canonicalPath) : SITE_URL);
    const imageUrl = ogImage ? toAbsoluteSiteUrl(ogImage) : DEFAULT_OG_IMAGE;

    return (
        <Helmet>
            <title>{fullTitle}</title>
            <meta name="description" content={description} />
            {keywords && <meta name="keywords" content={keywords} />}
            <meta name="robots" content={noIndex ? 'noindex, nofollow' : 'index, follow'} />
            {!noIndex && <link rel="canonical" href={canonical} />}

            {/* Open Graph / Facebook */}
            <meta property="og:type" content={type} />
            <meta property="og:site_name" content="Swamy Slabs" />
            {!noIndex && <meta property="og:url" content={canonical} />}
            <meta property="og:title" content={fullTitle} />
            <meta property="og:description" content={description} />
            <meta property="og:image" content={imageUrl} />
            <meta property="og:image:alt" content="Swamy Slabs - Premium Natural Stone" />
            <meta property="og:locale" content="en_IN" />

            {/* Twitter Card */}
            <meta name="twitter:card" content="summary_large_image" />
            <meta name="twitter:title" content={fullTitle} />
            <meta name="twitter:description" content={description} />
            <meta name="twitter:image" content={imageUrl} />
        </Helmet>
    );
};

export default SEO;
