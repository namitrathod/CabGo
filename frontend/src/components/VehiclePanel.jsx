// import React from 'react'
import cabgo from '../assets/uberBlack_icon.webp'
import suvcab from '../assets/BlackSUV.webp'
import sedan from '../assets/sedan.webp'

import PropTypes from 'prop-types';

const VehiclePanel = (props) => {
    const { pickupLocation, destinationLocation } = props;
    
    // Calculate distance between two points using Haversine formula
    const calculateDistance = (lat1, lon1, lat2, lon2) => {
        const R = 6371; // Earth's radius in kilometers
        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLon = (lon2 - lon1) * Math.PI / 180;
        const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
                Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
                Math.sin(dLon/2) * Math.sin(dLon/2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
        return R * c;
    };

    // Calculate dynamic pricing
    const calculateFare = (baseRate, distance) => {
        const baseFare = baseRate;
        const perKmRate = 2.5;
        const minimumFare = baseRate;
        const calculatedFare = baseFare + (distance * perKmRate);
        return Math.max(calculatedFare, minimumFare);
    };

    // Calculate ETA based on distance
    const calculateETA = (distance) => {
        const avgSpeed = 25; // km/h in city traffic
        const timeInMinutes = Math.round((distance / avgSpeed) * 60);
        return Math.max(timeInMinutes, 2); // Minimum 2 minutes
    };

    // Get distance and calculate dynamic values
    const distance = pickupLocation && destinationLocation ? 
        calculateDistance(
            pickupLocation.coordinates[1], 
            pickupLocation.coordinates[0],
            destinationLocation.coordinates[1], 
            destinationLocation.coordinates[0]
        ) : 5; // Default 5km if no locations

    const vehicles = [
        {
            id: 1,
            name: 'Uber GO',
            type: 'car',
            capacity: 4,
            baseRate: 15,
            fare: Math.round(calculateFare(15, distance)),
            image: cabgo,
            description: 'Affordable, compact rides',
            eta: `${calculateETA(distance)} min away`
        },
        {
            id: 2,
            name: 'SUV',
            type: 'car',
            capacity: 6,
            baseRate: 25,
            fare: Math.round(calculateFare(25, distance)),
            image: suvcab,
            description: 'Spacious rides for groups',
            eta: `${calculateETA(distance) + 1} min away`
        },
        {
            id: 3,
            name: 'Auto',
            type: 'auto',
            capacity: 3,
            baseRate: 10,
            fare: Math.round(calculateFare(10, distance)),
            image: sedan,
            description: 'Quick and economical',
            eta: `${Math.max(calculateETA(distance) - 1, 1)} min away`
        }
    ];

    const handleVehicleClick = (vehicle) => {
        if (props.onVehicleSelect) {
            props.onVehicleSelect(vehicle);
        }
    };

    return (
        <div>
            <h5 onClick={() => props.setvehiclePanelOpen(false)} className='p-3 text-right w-[93%] absolute top-0'>
                <i className=' text-xl text-gray-200 ri-arrow-down-wide-line'></i>
            </h5>
            <h3 className='text-2xl font-semibold mb-2'>Choose a Vehicle</h3>
            
            {/* Trip Summary */}
            {pickupLocation && destinationLocation && (
                <div className='mb-4 p-3 bg-gray-50 rounded-lg'>
                    <div className='flex items-center gap-2 mb-2'>
                        <i className="ri-road-map-line text-[#10b461]"></i>
                        <span className='text-sm font-medium'>Trip Distance: {(distance * 0.621371).toFixed(1)} miles</span>
                    </div>
                    <div className='flex items-center gap-2'>
                        <i className="ri-time-line text-[#10b461]"></i>
                        <span className='text-sm font-medium'>Estimated Time: {Math.round(distance * 2)} min</span>
                    </div>
                </div>
            )}

            {vehicles.map((vehicle) => (
                <div 
                    key={vehicle.id}
                    onClick={() => handleVehicleClick(vehicle)} 
                    className='flex border-2 hover:border-[#10b461] active:border-black mb-2 rounded-xl w-full p-3 items-center justify-between cursor-pointer transition-colors'
                >
                    <img className='h-10' src={vehicle.image} alt={vehicle.name} />
                    <div className='ml-2 w-1/2'>
                        <h4 className='font-medium text-base'>
                            {vehicle.name}
                            <span><i className='ri-user-3-fill'></i></span>
                        </h4>
                        <h5 className='font-medium text-sm'>{vehicle.eta}</h5>
                        <p className='font-normal text-xs'>{vehicle.description}</p>
                    </div>
                    <div className='text-right'>
                        <h2 className='text-xl font-semibold'>${vehicle.fare}</h2>
                        <p className='text-xs text-gray-500'>Base: ${vehicle.baseRate}</p>
                    </div>
                </div>
            ))}
        </div>
    );
};

VehiclePanel.propTypes = {
    setvehiclePanelOpen: PropTypes.func.isRequired,
    onVehicleSelect: PropTypes.func.isRequired,
    pickupLocation: PropTypes.object,
    destinationLocation: PropTypes.object,
};

export default VehiclePanel;