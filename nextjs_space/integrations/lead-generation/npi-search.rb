require 'json'
require 'nppes_api'
require 'timeout'
input = JSON.parse(STDIN.read)
params = { version: '2.1', enumeration_type: input.fetch('entityType'), taxonomy_description: 'Psych/Mental Health', state: input.fetch('state'), address_purpose: 'LOCATION', limit: 200, skip: input.fetch('skip', 0) }
params[:city] = input['city'] unless input['city'].to_s.empty?
params[:postal_code] = input['postalCode'] unless input['postalCode'].to_s.empty?
result = Timeout.timeout(60) { NPPESApi.search(params).raw_data }
puts(result.is_a?(String) ? result : JSON.generate(result))
