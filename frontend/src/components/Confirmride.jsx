// import React from 'react';
import PropTypes from 'prop-types';

const ConfirmRidePanel = (props) => {
    const { selectedVehicle, pickup, destination, onConfirm, pickupLocation, destinationLocation } = props;

    // Calculate trip details
    const calculateTripTime = () => {
        if (!selectedVehicle) return 'N/A';
        return selectedVehicle.eta || '5 min';
    };

    const calculateDistance = () => {
        if (!pickupLocation || !destinationLocation) return 'N/A';
        
        const lat1 = pickupLocation.coordinates[1];
        const lon1 = pickupLocation.coordinates[0];
        const lat2 = destinationLocation.coordinates[1];
        const lon2 = destinationLocation.coordinates[0];
        
        const R = 6371; // Earth's radius in kilometers
        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLon = (lon2 - lon1) * Math.PI / 180;
        const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
                Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
                Math.sin(dLon/2) * Math.sin(dLon/2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
        const distance = R * c;
        
        return `${(distance * 0.621371).toFixed(1)} miles`;
    };

    return (
        <div>
            <h5 className='p-1 text-center w-[93%] absolute top-0' onClick={() => {
                props.setConfirmRidePanel(false)
            }}><i className="text-3xl text-gray-200 ri-arrow-down-wide-line"></i></h5>
            <h3 className='text-2xl font-semibold mb-5'>Confirm your Ride</h3>

            <div className='flex gap-2 justify-between flex-col items-center'>
                <img className='h-20' src={selectedVehicle?.image || "https://swyft.pl/wp-content/uploads/2023/05/how-many-people-can-a-uberx-take.jpg"} alt="" />
                <div className='w-full mt-5'>
                    <div className='flex items-center gap-5 p-3 border-b-2'>
                        <i className="ri-map-pin-user-fill text-[#10b461]"></i>
                        <div>
                            <h3 className='text-lg font-medium'>Pickup Location</h3>
                            <p className='text-sm -mt-1 text-gray-600'>{pickup || 'Select pickup location'}</p>
                        </div>
                    </div>
                    <div className='flex items-center gap-5 p-3 border-b-2'>
                        <i className="text-lg ri-map-pin-2-fill text-[#10b461]"></i>
                        <div>
                            <h3 className='text-lg font-medium'>Destination</h3>
                            <p className='text-sm -mt-1 text-gray-600'>{destination || 'Select destination'}</p>
                        </div>
                    </div>
                    <div className='flex items-center gap-5 p-3 border-b-2'>
                        <i className="ri-time-line text-[#10b461]"></i>
                        <div>
                            <h3 className='text-lg font-medium'>Estimated Time</h3>
                            <p className='text-sm -mt-1 text-gray-600'>{calculateTripTime()}</p>
                        </div>
                    </div>
                    <div className='flex items-center gap-5 p-3 border-b-2'>
                        <i className="ri-road-map-line text-[#10b461]"></i>
                        <div>
                            <h3 className='text-lg font-medium'>Distance</h3>
                            <p className='text-sm -mt-1 text-gray-600'>{calculateDistance()}</p>
                        </div>
                    </div>
                    <div className='flex items-center gap-5 p-3'>
                        <i className="ri-currency-line text-[#10b461]"></i>
                        <div>
                            <h3 className='text-lg font-medium'>${selectedVehicle?.fare || 20}</h3>
                            <p className='text-sm -mt-1 text-gray-600'>Cash Payment</p>
                        </div>
                    </div>
                </div>
                <button 
                    onClick={onConfirm}
                    disabled={!pickup || !destination || !selectedVehicle}
                    className='w-full mt-5 bg-[#10b461] text-white font-semibold p-3 rounded-lg disabled:bg-gray-400 disabled:cursor-not-allowed text-lg'
                >
                    Confirm Ride
                </button>
            </div>
        </div>
    );
}
ConfirmRidePanel.propTypes = {
    setConfirmRidePanel: PropTypes.func.isRequired,
    selectedVehicle: PropTypes.object,
    pickup: PropTypes.string,
    destination: PropTypes.string,
    pickupLocation: PropTypes.object,
    destinationLocation: PropTypes.object,
    onConfirm: PropTypes.func.isRequired,
};

export default ConfirmRidePanel;