suppressPackageStartupMessages(library(jsonlite))
args <- fromJSON(file('stdin'))
rows <- suppressMessages(npi::npi_search(
  enumeration_type = if (args$entityType == 'NPI-1') 'ind' else 'org',
  taxonomy_description = 'Psych/Mental Health', state = args$state,
  city = if (nzchar(args$city)) args$city else NULL,
  postal_code = if (nzchar(args$postalCode)) args$postalCode else NULL,
  address_purpose = 'LOCATION', limit = as.integer(args$skip + 200)
))
# npi_search owns pagination; expose only the requested window to NPsprout.
if (nrow(rows) > args$skip) rows <- rows[seq.int(args$skip + 1, min(nrow(rows), args$skip + 200)), , drop=FALSE] else rows <- rows[0, , drop=FALSE]
cat(toJSON(list(results=rows), dataframe='rows', auto_unbox=TRUE, na='null', null='null'))
