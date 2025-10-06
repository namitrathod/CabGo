import { useState, useEffect } from 'react';
import PropTypes from 'prop-types';

const LocationSearchPanel = (props) => {
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState([]);
    const [isSearching, setIsSearching] = useState(false);
    const { placeholder = "Search for an address..." } = props;

    // Search for addresses using Mapbox Geocoding API
    const searchAddresses = async (query) => {
        if (!query || query.length < 3) {
            setSearchResults([]);
            return;
        }

        setIsSearching(true);
        try {
            const response = await fetch(
                `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(query)}.json?access_token=${import.meta.env.VITE_MAPBOX_TOKEN}&limit=5&country=US`
            );
            const data = await response.json();
            
            if (data.features) {
                setSearchResults(data.features.map(feature => ({
                    id: feature.id,
                    address: feature.place_name,
                    coordinates: feature.center
                })));
            }
        } catch (error) {
            console.error('Error searching addresses:', error);
            setSearchResults([]);
        } finally {
            setIsSearching(false);
        }
    };

    // Debounce search
    useEffect(() => {
        const timeoutId = setTimeout(() => {
            searchAddresses(searchQuery);
        }, 300);

        return () => clearTimeout(timeoutId);
    }, [searchQuery]);

    const handleLocationSelect = (location) => {
        // Pass the selected location back to parent
        if (props.onLocationSelect) {
            props.onLocationSelect(location);
        }
        // Only close the search panel; don't open vehicle panel automatically
        props.setpanelopen(false);
    };

    return (
        <div className="p-4">
            <div className="mb-4">
                <input
                    type="text"
                    placeholder={placeholder}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full p-3 bg-[#eee] rounded-lg text-lg placeholder:text-base border-0 focus:outline-none focus:ring-2 focus:ring-[#10b461]"
                />
                {isSearching && (
                    <div className="text-center py-2">
                        <div className="inline-block animate-spin rounded-full h-4 w-4 border-b-2 border-[#10b461]"></div>
                        <span className="ml-2 text-sm text-gray-600">Searching...</span>
                    </div>
                )}
            </div>

            <div className="max-h-60 overflow-y-auto">
                {searchResults.length > 0 ? (
                    searchResults.map((location, index) => (
                        <div
                            key={location.id}
                            onClick={() => handleLocationSelect(location)}
                            className="flex border-2 p-3 border-gray-100 hover:border-[#10b461] active:border-black rounded-xl gap-4 items-center my-2 mx-2 justify-start cursor-pointer transition-colors"
                        >
                            <div className="bg-[#eee] h-8 p-0.3 flex items-center w-12 justify-center rounded-full">
                                <i className="ri-map-pin-fill text-xl"></i>
                            </div>
                            <div className="flex-1">
                                <h4 className="text-lg font-medium">{location.address}</h4>
                            </div>
                        </div>
                    ))
                ) : searchQuery.length >= 3 && !isSearching ? (
                    <div className="text-center py-4 text-gray-500">
                        No addresses found
                    </div>
                ) : null}
            </div>
        </div>
    );
};
LocationSearchPanel.propTypes = {
    setpanelopen: PropTypes.func.isRequired,
    onLocationSelect: PropTypes.func,
};

export default LocationSearchPanel;