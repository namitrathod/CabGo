import React, { useState } from 'react';
import axios from 'axios';
import PropTypes from 'prop-types';

const LookingForDriver = (props) => {
    const { selectedVehicle, pickup, destination, pickupLocation, destinationLocation } = props;
    const [showCancelDialog, setShowCancelDialog] = useState(false);

    // Calculate distance in miles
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
            <div className='absolute top-4 right-4' onClick={() => {
                setShowCancelDialog(true);
            }}>
                <button className='bg-gray-200 hover:bg-gray-300 text-gray-600 hover:text-gray-800 w-8 h-8 rounded-full flex items-center justify-center transition-colors'>
                    <i className="ri-close-line text-lg"></i>
                </button>
            </div>
            <h3 className='text-2xl font-semibold mb-5'>Looking for a Driver</h3>

            <div className='flex gap-2 justify-between flex-col items-center'>
                <img className='h-20' src={selectedVehicle?.image || "https://swyft.pl/wp-content/uploads/2023/05/how-many-people-can-a-uberx-take.jpg"} alt={selectedVehicle?.name || "Vehicle"} />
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
            </div>
            
            {/* Cancel Confirmation Dialog */}
            {showCancelDialog && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-lg p-6 mx-4 max-w-sm w-full">
                        <h3 className="text-lg font-semibold mb-4">Cancel Ride Request?</h3>
                        <p className="text-gray-600 mb-6">
                            Are you sure you want to cancel this ride request? You'll need to start over to book a new ride.
                        </p>
                        <div className="flex gap-3">
                            <button
                                onClick={() => setShowCancelDialog(false)}
                                className="flex-1 bg-gray-200 text-gray-800 py-2 px-4 rounded-lg hover:bg-gray-300 transition-colors"
                            >
                                Keep Looking
                            </button>
                            <button
                                onClick={async () => {
                                    setShowCancelDialog(false);
                                    try {
                                        const token = localStorage.getItem('token');
                                        const res = await axios.post(`${import.meta.env.VITE_BASE_URL}/rides/cancel`, {}, {
                                            headers: { Authorization: `Bearer ${token}` }
                                        });
                                        try {
                                            if (res?.data?.ride?._id) {
                                                localStorage.setItem('cancelledRideId', res.data.ride._id);
                                            }
                                            localStorage.removeItem('activeRideId');
                                            localStorage.setItem('suppressLFDR', 'true');
                                        } catch (_) {}
                                    } catch (e) {
                                        // ignore errors, local fallback below
                                    }
                                    props.setVehicleFound(false);
                                }}
                                className="flex-1 bg-red-500 text-white py-2 px-4 rounded-lg hover:bg-red-600 transition-colors"
                            >
                                Cancel Ride
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
LookingForDriver.propTypes = {
    setVehicleFound: PropTypes.func.isRequired,
    selectedVehicle: PropTypes.object,
    pickup: PropTypes.string,
    destination: PropTypes.string,
    pickupLocation: PropTypes.object,
    destinationLocation: PropTypes.object,
};

export default LookingForDriver;