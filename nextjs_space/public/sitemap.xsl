<?xml version="1.0" encoding="UTF-8"?>
<xsl:stylesheet version="2.0"
  xmlns:xsl="http://www.w3.org/1999/XSL/Transform"
  xmlns:sitemap="http://www.sitemaps.org/schemas/sitemap/0.9">

  <xsl:output method="html" version="1.0" encoding="UTF-8" indent="yes"/>

  <xsl:template match="/">
    <html lang="en">
      <head>
        <title>Sitemap — NP Sprout</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: #f8fafc;
            color: #1e293b;
            line-height: 1.6;
          }
          .header {
            background: linear-gradient(135deg, #074469, #0a5a8a);
            color: white;
            padding: 2.5rem 1.5rem;
            text-align: center;
          }
          .header h1 {
            font-size: 1.75rem;
            font-weight: 700;
            margin-bottom: 0.5rem;
          }
          .header p {
            font-size: 0.95rem;
            opacity: 0.85;
          }
          .container {
            max-width: 900px;
            margin: 0 auto;
            padding: 2rem 1.5rem;
          }
          .count {
            font-size: 0.875rem;
            color: #64748b;
            margin-bottom: 1.25rem;
            font-weight: 500;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            background: white;
            border-radius: 12px;
            overflow: hidden;
            box-shadow: 0 1px 3px rgba(0,0,0,0.08), 0 1px 2px rgba(0,0,0,0.06);
          }
          th {
            background: #f1f5f9;
            text-align: left;
            padding: 0.875rem 1.25rem;
            font-size: 0.75rem;
            font-weight: 600;
            text-transform: uppercase;
            letter-spacing: 0.05em;
            color: #64748b;
            border-bottom: 1px solid #e2e8f0;
          }
          td {
            padding: 0.75rem 1.25rem;
            font-size: 0.875rem;
            border-bottom: 1px solid #f1f5f9;
          }
          tr:last-child td { border-bottom: none; }
          tr:hover td { background: #f8fafc; }
          a {
            color: #074469;
            text-decoration: none;
            font-weight: 500;
          }
          a:hover { text-decoration: underline; }
          .priority {
            display: inline-block;
            padding: 0.15rem 0.5rem;
            border-radius: 9999px;
            font-size: 0.75rem;
            font-weight: 600;
          }
          .priority-high { background: #dcfce7; color: #166534; }
          .priority-med { background: #dbeafe; color: #1e40af; }
          .priority-low { background: #f1f5f9; color: #64748b; }
          .footer {
            text-align: center;
            padding: 2rem;
            color: #94a3b8;
            font-size: 0.8rem;
          }
          @media (max-width: 640px) {
            .hide-mobile { display: none; }
            td, th { padding: 0.625rem 0.75rem; }
          }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>🗺️ NP Sprout — Sitemap</h1>
          <p>All public pages indexed for search engines</p>
        </div>
        <div class="container">
          <p class="count">
            <xsl:value-of select="count(sitemap:urlset/sitemap:url)"/> URLs in this sitemap
          </p>
          <table>
            <thead>
              <tr>
                <th>URL</th>
                <th class="hide-mobile">Frequency</th>
                <th>Priority</th>
              </tr>
            </thead>
            <tbody>
              <xsl:for-each select="sitemap:urlset/sitemap:url">
                <xsl:sort select="sitemap:priority" order="descending" data-type="number" />
                <tr>
                  <td>
                    <a href="{sitemap:loc}">
                      <xsl:value-of select="sitemap:loc"/>
                    </a>
                  </td>
                  <td class="hide-mobile">
                    <xsl:value-of select="sitemap:changefreq"/>
                  </td>
                  <td>
                    <xsl:choose>
                      <xsl:when test="sitemap:priority &gt;= 0.8">
                        <span class="priority priority-high"><xsl:value-of select="sitemap:priority"/></span>
                      </xsl:when>
                      <xsl:when test="sitemap:priority &gt;= 0.6">
                        <span class="priority priority-med"><xsl:value-of select="sitemap:priority"/></span>
                      </xsl:when>
                      <xsl:otherwise>
                        <span class="priority priority-low"><xsl:value-of select="sitemap:priority"/></span>
                      </xsl:otherwise>
                    </xsl:choose>
                  </td>
                </tr>
              </xsl:for-each>
            </tbody>
          </table>
        </div>
        <div class="footer">
          Generated by NP Sprout · <a href="/">Return to homepage</a>
        </div>
      </body>
    </html>
  </xsl:template>
</xsl:stylesheet>
